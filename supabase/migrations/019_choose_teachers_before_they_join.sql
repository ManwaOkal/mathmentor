-- Migration 019: Choose teachers before they join
--
-- An administrator can plan who teaches each class while invites are still open. Someone's classes
-- become theirs the moment they join.
-- Run 016 to 018 first, and this before deploying the backend that uses it. Safe to run more than once.

BEGIN;

-- The invite of the person who will teach the class. Only counts until the class has a teacher.
ALTER TABLE public.school_classes
    ADD COLUMN IF NOT EXISTS invite_id UUID REFERENCES public.school_invites(invite_id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_school_classes_invite ON public.school_classes(invite_id);

-- Everything here holds the school first, then the invite, then the class, so that no two changes wait for each other

CREATE OR REPLACE FUNCTION public.plan_class_teacher(p_admin_id UUID, p_class_id UUID, p_invite_id UUID)
RETURNS VOID AS $$
DECLARE
    v_class public.school_classes := public.class_to_change(p_admin_id, p_class_id);
BEGIN
    IF v_class.classroom_id IS NOT NULL THEN
        RAISE EXCEPTION 'class_has_teacher';
    END IF;
    PERFORM 1 FROM public.school_invites
    WHERE invite_id = p_invite_id AND school_id = v_class.school_id AND used_at IS NULL AND expires_at >= NOW()
    FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'invite_closed';
    END IF;
    UPDATE public.school_classes SET invite_id = p_invite_id WHERE class_id = p_class_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- The same as in 017, and gives the person the classes that were waiting for them
CREATE OR REPLACE FUNCTION public.join_school(p_user_id UUID, p_code TEXT)
RETURNS UUID AS $$
DECLARE
    v_invite public.school_invites;
    v_member public.school_members;
    v_admin_id UUID;
    v_class_id UUID;
BEGIN
    PERFORM 1 FROM public.schools WHERE school_id = (SELECT school_id FROM public.school_invites WHERE code = p_code) FOR UPDATE;
    -- Locked, so two people can't use the same link at once
    SELECT * INTO v_invite FROM public.school_invites WHERE code = p_code FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'invite_not_found';
    END IF;

    SELECT * INTO v_member FROM public.school_members WHERE user_id = p_user_id;
    IF v_member.school_id = v_invite.school_id AND (v_member.role = 'admin' OR v_invite.role = 'teacher' OR v_invite.used_by = p_user_id) THEN
        RETURN v_member.school_id;
    ELSIF v_member.school_id <> v_invite.school_id THEN
        RAISE EXCEPTION 'already_in_school';
    ELSIF v_invite.used_at IS NOT NULL THEN
        RAISE EXCEPTION 'invite_used';
    ELSIF v_invite.expires_at < NOW() THEN
        RAISE EXCEPTION 'invite_expired';
    END IF;

    -- A teacher who already belongs to the school can be given a link to run it
    IF v_member.school_id = v_invite.school_id THEN
        UPDATE public.school_members SET role = 'admin' WHERE user_id = p_user_id;
    ELSE
        INSERT INTO public.school_members (user_id, school_id, role) VALUES (p_user_id, v_invite.school_id, v_invite.role);
    END IF;
    UPDATE public.school_invites SET used_by = p_user_id, used_at = NOW() WHERE invite_id = v_invite.invite_id;

    -- A school whose administrators have all deleted their accounts still lets people in, without classes
    SELECT user_id INTO v_admin_id FROM public.school_members WHERE school_id = v_invite.school_id AND role = 'admin' LIMIT 1;
    IF v_admin_id IS NOT NULL THEN
        FOR v_class_id IN SELECT class_id FROM public.school_classes WHERE invite_id = v_invite.invite_id AND classroom_id IS NULL ORDER BY name LOOP
            PERFORM public.set_class_teacher(v_admin_id, v_class_id, p_user_id);
        END LOOP;
    END IF;
    RETURN v_invite.school_id;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_in_school';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.plan_class_teacher(UUID, UUID, UUID), public.join_school(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_class_teacher(UUID, UUID, UUID), public.join_school(UUID, TEXT) TO service_role;

COMMIT;
