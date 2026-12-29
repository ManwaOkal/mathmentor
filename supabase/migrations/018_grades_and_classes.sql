-- Migration 018: Grades and classes
--
-- A school's administrators list its grades and the classes in each one, and choose who teaches each
-- class. Choosing a teacher makes the class a classroom of theirs, with a join code for students.
-- Run 016 and 017 first, and this before deploying the backend that uses it. Safe to run more than once.

BEGIN;

CREATE TABLE IF NOT EXISTS public.school_grades (
    grade_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(school_id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_school_grades_name ON public.school_grades(school_id, lower(name));

CREATE TABLE IF NOT EXISTS public.school_classes (
    class_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES public.schools(school_id) ON DELETE CASCADE,
    -- A grade can't be deleted while it has classes
    grade_id UUID NOT NULL REFERENCES public.school_grades(grade_id),
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
    -- Empty until the class has a teacher
    classroom_id UUID UNIQUE REFERENCES public.classrooms(classroom_id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_school_classes_name ON public.school_classes(grade_id, lower(name));
CREATE INDEX IF NOT EXISTS idx_school_classes_school ON public.school_classes(school_id);

-- Only the backend reads and writes these, so there are no policies
ALTER TABLE public.school_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_classes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_grades, public.school_classes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.school_grades, public.school_classes TO service_role;

-- The class, once this person is known to run its school. Holds the school, so changes happen one at a time.
CREATE OR REPLACE FUNCTION public.class_to_change(p_admin_id UUID, p_class_id UUID)
RETURNS public.school_classes AS $$
DECLARE
    v_school_id UUID;
    v_class public.school_classes;
BEGIN
    SELECT school_id INTO v_school_id FROM public.school_members WHERE user_id = p_admin_id;
    PERFORM 1 FROM public.schools WHERE school_id = v_school_id FOR UPDATE;
    IF NOT EXISTS (SELECT 1 FROM public.school_members WHERE user_id = p_admin_id AND school_id = v_school_id AND role = 'admin') THEN
        RAISE EXCEPTION 'not_school_admin';
    END IF;
    SELECT * INTO v_class FROM public.school_classes WHERE class_id = p_class_id AND school_id = v_school_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'class_not_found';
    END IF;
    RETURN v_class;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Gives a class to a teacher. If someone else had it, its notes and lessons move with it.
CREATE OR REPLACE FUNCTION public.set_class_teacher(p_admin_id UUID, p_class_id UUID, p_teacher_id UUID)
RETURNS VOID AS $$
DECLARE
    v_class public.school_classes := public.class_to_change(p_admin_id, p_class_id);
    v_before UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.school_members WHERE user_id = p_teacher_id AND school_id = v_class.school_id) THEN
        RAISE EXCEPTION 'member_not_found';
    END IF;

    IF v_class.classroom_id IS NULL THEN
        INSERT INTO public.classrooms (teacher_id, name, description, join_code)
        VALUES (p_teacher_id, v_class.name, (SELECT name FROM public.school_grades WHERE grade_id = v_class.grade_id), public.generate_join_code())
        RETURNING classroom_id INTO v_class.classroom_id;
        UPDATE public.school_classes SET classroom_id = v_class.classroom_id WHERE class_id = p_class_id;
        RETURN;
    END IF;

    SELECT teacher_id INTO v_before FROM public.classrooms WHERE classroom_id = v_class.classroom_id FOR UPDATE;
    IF v_before = p_teacher_id THEN
        RETURN;
    END IF;
    -- The same lessons that class_lessons in tutoring/progress.py finds, except any that name another class
    UPDATE public.learning_activities AS lesson SET teacher_id = p_teacher_id
    WHERE lesson.teacher_id = v_before AND (
        lesson.classroom_id = v_class.classroom_id
        OR lesson.classroom_id IS NULL AND (
            lesson.metadata->>'classroom_id' = v_class.classroom_id::TEXT
            OR lesson.settings->>'classroom_id' = v_class.classroom_id::TEXT
            OR EXISTS (SELECT 1 FROM public.teacher_documents AS document WHERE document.document_id = lesson.document_id
                AND document.classroom_id = v_class.classroom_id AND document.teacher_id = v_before)
        )
    );
    UPDATE public.activity_documents AS link SET teacher_id = p_teacher_id
    FROM public.learning_activities AS lesson
    WHERE link.activity_id = lesson.activity_id AND link.teacher_id = v_before AND lesson.teacher_id = p_teacher_id;
    UPDATE public.teacher_documents SET teacher_id = p_teacher_id WHERE classroom_id = v_class.classroom_id AND teacher_id = v_before;
    UPDATE public.classrooms SET teacher_id = p_teacher_id WHERE classroom_id = v_class.classroom_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Takes a class off the list, unless students or a teacher have started using it
CREATE OR REPLACE FUNCTION public.delete_school_class(p_admin_id UUID, p_class_id UUID)
RETURNS VOID AS $$
DECLARE
    v_class public.school_classes := public.class_to_change(p_admin_id, p_class_id);
BEGIN
    IF v_class.classroom_id IS NOT NULL THEN
        -- Waits for anyone joining right now
        PERFORM 1 FROM public.classrooms WHERE classroom_id = v_class.classroom_id FOR UPDATE;
        IF EXISTS (SELECT 1 FROM public.student_enrollments WHERE classroom_id = v_class.classroom_id)
            OR EXISTS (SELECT 1 FROM public.teacher_documents WHERE classroom_id = v_class.classroom_id)
            OR EXISTS (SELECT 1 FROM public.learning_activities WHERE classroom_id = v_class.classroom_id
                OR metadata->>'classroom_id' = v_class.classroom_id::TEXT OR settings->>'classroom_id' = v_class.classroom_id::TEXT) THEN
            RAISE EXCEPTION 'class_in_use';
        END IF;
    END IF;
    DELETE FROM public.school_classes WHERE class_id = p_class_id;
    DELETE FROM public.classrooms WHERE classroom_id = v_class.classroom_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.class_to_change(UUID, UUID), public.set_class_teacher(UUID, UUID, UUID),
    public.delete_school_class(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_class_teacher(UUID, UUID, UUID), public.delete_school_class(UUID, UUID) TO service_role;

COMMIT;
