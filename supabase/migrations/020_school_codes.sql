-- Migration 020: One code for each school's students
--
-- Students enter their school's code, then pick their class from the ones its teachers have made.
-- Schools no longer list grades and classes themselves. The tables from 018 and 019 stay as they
-- are, but nothing uses them any more.
-- Run 016 to 019 first, and this before deploying the backend that uses it. Safe to run more than once.

BEGIN;

ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS join_code VARCHAR(10);

-- Schools and classes share one box on the student's page, so no two of them can have the same code
CREATE OR REPLACE FUNCTION public.generate_join_code()
RETURNS VARCHAR(10) AS $$
DECLARE
    v_code VARCHAR(10);
BEGIN
    LOOP
        v_code := upper(substring(md5(random()::TEXT) FROM 1 FOR 6));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.classrooms WHERE join_code = v_code)
            AND NOT EXISTS (SELECT 1 FROM public.schools WHERE join_code = v_code);
    END LOOP;
    RETURN v_code;
END;
$$ LANGUAGE plpgsql SET search_path = '';
GRANT EXECUTE ON FUNCTION public.generate_join_code() TO service_role;

UPDATE public.schools SET join_code = public.generate_join_code() WHERE join_code IS NULL;
ALTER TABLE public.schools
    ALTER COLUMN join_code SET DEFAULT public.generate_join_code(),
    ALTER COLUMN join_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_schools_join_code ON public.schools(join_code);

-- Who has entered a school's code, whether or not they have picked a class yet
CREATE TABLE IF NOT EXISTS public.school_students (
    school_id UUID NOT NULL REFERENCES public.schools(school_id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (school_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_school_students_student ON public.school_students(student_id);

-- Only the backend reads and writes this, so there are no policies
ALTER TABLE public.school_students ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_students FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.school_students TO service_role;

COMMIT;
