-- Migration 017: Only the site administrator creates schools
--
-- The site administrator (raw_app_meta_data role "admin") creates a school and sends a link to the
-- person who will run it. That link makes them the school's administrator, and they invite the teachers.
--
-- Run this before deploying the backend that uses it. Safe to run more than once.

BEGIN;

-- What the person becomes when they use the link
ALTER TABLE public.school_invites
    ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'teacher' CHECK (role IN ('admin', 'teacher'));

-- People can no longer set up a school themselves
DROP FUNCTION IF EXISTS public.create_school(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.join_school(p_user_id UUID, p_code TEXT)
RETURNS UUID AS $$
DECLARE
    v_invite public.school_invites;
    v_member public.school_members;
BEGIN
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
    RETURN v_invite.school_id;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_in_school';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.join_school(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_school(UUID, TEXT) TO service_role;

COMMIT;
