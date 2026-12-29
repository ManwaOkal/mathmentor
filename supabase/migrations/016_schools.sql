-- Migration 016: Schools
--
-- Anyone can set up a school and becomes its administrator. Administrators invite teachers with
-- single-use links. Being in a school is what makes someone a teacher.
--
-- Roles now come from raw_app_meta_data, which only the server can change. Before this they came
-- from raw_user_meta_data, which people can edit themselves.
--
-- Run this before deploying the backend that reads the new role, or teachers can't get in.
-- Safe to run more than once.

BEGIN;

-- Keep today's teachers. First run only: later on, anyone could have written "teacher" there.
DO $$
BEGIN
    IF to_regclass('public.schools') IS NULL THEN
        UPDATE auth.users
        SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', raw_user_meta_data->>'role')
        WHERE raw_user_meta_data->>'role' IN ('teacher', 'admin')
        AND raw_app_meta_data->>'role' IS NULL;
    END IF;
END $$;

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.schools (
    school_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 150),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- One school per person
CREATE TABLE IF NOT EXISTS public.school_members (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES public.schools(school_id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('admin', 'teacher')),
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_school_members_school ON public.school_members(school_id);

CREATE TABLE IF NOT EXISTS public.school_invites (
    invite_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(school_id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
    code TEXT NOT NULL UNIQUE,
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW() + INTERVAL '14 days',
    used_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    used_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_school_invites_school ON public.school_invites(school_id);

-- Only the backend reads and writes these, so there are no policies
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schools, public.school_members, public.school_invites FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.schools, public.school_members, public.school_invites TO service_role;

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Joining a school gives teacher access, and leaving takes it away
CREATE OR REPLACE FUNCTION public.set_teacher_access()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE auth.users
    SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb)
        || jsonb_build_object('role', CASE WHEN TG_OP = 'DELETE' THEN 'student' ELSE 'teacher' END)
    WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END
    AND raw_app_meta_data->>'role' IS DISTINCT FROM 'admin';
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS set_teacher_access ON public.school_members;
CREATE TRIGGER set_teacher_access
    AFTER INSERT OR DELETE ON public.school_members
    FOR EACH ROW EXECUTE FUNCTION public.set_teacher_access();

-- The backend turns the messages these functions raise into words (api/routers/school.py)

CREATE OR REPLACE FUNCTION public.create_school(p_user_id UUID, p_name TEXT)
RETURNS UUID AS $$
DECLARE
    v_school_id UUID;
BEGIN
    INSERT INTO public.schools (name, created_by) VALUES (p_name, p_user_id) RETURNING school_id INTO v_school_id;
    INSERT INTO public.school_members (user_id, school_id, role) VALUES (p_user_id, v_school_id, 'admin');
    RETURN v_school_id;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_in_school';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.join_school(p_user_id UUID, p_code TEXT)
RETURNS UUID AS $$
DECLARE
    v_invite public.school_invites;
    v_school_id UUID;
BEGIN
    -- Locked, so two people can't use the same link at once
    SELECT * INTO v_invite FROM public.school_invites WHERE code = p_code FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'invite_not_found';
    END IF;

    SELECT school_id INTO v_school_id FROM public.school_members WHERE user_id = p_user_id;
    IF v_school_id = v_invite.school_id THEN
        RETURN v_school_id;
    ELSIF v_school_id IS NOT NULL THEN
        RAISE EXCEPTION 'already_in_school';
    ELSIF v_invite.used_at IS NOT NULL THEN
        RAISE EXCEPTION 'invite_used';
    ELSIF v_invite.expires_at < NOW() THEN
        RAISE EXCEPTION 'invite_expired';
    END IF;

    INSERT INTO public.school_members (user_id, school_id, role) VALUES (p_user_id, v_invite.school_id, 'teacher');
    UPDATE public.school_invites SET used_by = p_user_id, used_at = NOW() WHERE invite_id = v_invite.invite_id;
    RETURN v_invite.school_id;
EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'already_in_school';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- p_role is 'admin' or 'teacher', or NULL to remove them from the school
CREATE OR REPLACE FUNCTION public.change_school_member(p_admin_id UUID, p_member_id UUID, p_role TEXT)
RETURNS VOID AS $$
DECLARE
    v_school_id UUID;
BEGIN
    SELECT school_id INTO v_school_id FROM public.school_members WHERE user_id = p_admin_id;
    -- One change at a time in each school, so two administrators can't remove each other at once
    PERFORM 1 FROM public.schools WHERE school_id = v_school_id FOR UPDATE;
    IF NOT EXISTS (SELECT 1 FROM public.school_members WHERE user_id = p_admin_id AND school_id = v_school_id AND role = 'admin') THEN
        RAISE EXCEPTION 'not_school_admin';
    ELSIF NOT EXISTS (SELECT 1 FROM public.school_members WHERE user_id = p_member_id AND school_id = v_school_id) THEN
        RAISE EXCEPTION 'member_not_found';
    ELSIF p_role IS DISTINCT FROM 'admin'
        AND NOT EXISTS (SELECT 1 FROM public.school_members WHERE school_id = v_school_id AND role = 'admin' AND user_id <> p_member_id) THEN
        RAISE EXCEPTION 'last_admin';
    END IF;

    IF p_role IS NULL THEN
        DELETE FROM public.school_members WHERE user_id = p_member_id;
    ELSE
        UPDATE public.school_members SET role = p_role WHERE user_id = p_member_id;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.set_teacher_access(), public.create_school(UUID, TEXT), public.join_school(UUID, TEXT),
    public.change_school_member(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_school(UUID, TEXT), public.join_school(UUID, TEXT),
    public.change_school_member(UUID, UUID, TEXT) TO service_role;

-- ============================================================================
-- ACCESS RULES
-- ============================================================================

-- This rule trusted the role people can edit themselves
DROP POLICY IF EXISTS "Teachers can manage their classrooms" ON public.classrooms;
CREATE POLICY "Teachers can manage their classrooms"
    ON public.classrooms FOR ALL
    USING (auth.uid() = teacher_id OR auth.jwt()->'app_metadata'->>'role' = 'admin');

COMMIT;
