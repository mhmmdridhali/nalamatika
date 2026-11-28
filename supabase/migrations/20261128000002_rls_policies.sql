-- Milestone M1: Row Level Security (RLS) Policies, Helper Functions, and Anti-Escalation Guards
-- Authority: PRD.md (section 8), .agents/rules/nalamatika.md, Supabase RLS best practices

-- 1. Non-exposed SECURITY DEFINER helper functions (never use auth.role() or user_metadata)
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.current_user_role_raw()
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles AS p
  WHERE p.id = (SELECT auth.uid())
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.current_user_is_active()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(
    (
      SELECT p.is_active
      FROM public.profiles AS p
      WHERE p.id = (SELECT auth.uid())
      LIMIT 1
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION private.is_superadmin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'superadmin'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_teacher()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'teacher'
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.teacher_can_edit_content()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    JOIN public.teacher_settings AS ts ON ts.teacher_id = p.id
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'teacher'
      AND p.is_active = true
      AND ts.can_edit_content = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_active_teacher_of(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS t
    JOIN public.teacher_students AS ts ON ts.teacher_id = t.id
    WHERE t.id = (SELECT auth.uid())
      AND t.role = 'teacher'
      AND t.is_active = true
      AND ts.student_id = p_student_id
      AND ts.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION private.can_read_attempt(p_attempt_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.attempts AS a
    WHERE a.id = p_attempt_id
      AND (
        a.student_id = (SELECT auth.uid())
        OR private.is_active_teacher_of(a.student_id)
        OR private.is_superadmin()
      )
  );
$$;

REVOKE ALL ON FUNCTION private.current_user_role_raw() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.current_user_is_active() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_superadmin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_teacher() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.teacher_can_edit_content() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_active_teacher_of(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_read_attempt(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.current_user_role_raw() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.current_user_is_active() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_superadmin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_teacher() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.teacher_can_edit_content() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_active_teacher_of(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_read_attempt(uuid) TO authenticated, service_role;

-- 2. Trigger preventing non-superadmin client modifications to role, is_active, email, or id
CREATE OR REPLACE FUNCTION private.protect_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND NOT private.is_superadmin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Insufficient privileges to modify protected profile columns'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.protect_profile_sensitive_columns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.protect_profile_sensitive_columns() TO authenticated, service_role;

CREATE TRIGGER trg_profiles_protect_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_profile_sensitive_columns();

-- 3. Least-privilege table GRANTS and Enable RLS on ALL 27 public tables
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

GRANT SELECT ON public.units, public.unit_prerequisites, public.activities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
REVOKE UPDATE, DELETE ON public.audit_log FROM authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.code_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unit_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unit_level_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_unlocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heartbeat ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies (strictly TO anon / TO authenticated, one permissive policy per command/role)

-- 4.1 profiles
CREATE POLICY profiles_select_authenticated
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY profiles_insert_authenticated
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY profiles_update_authenticated
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  id = (SELECT auth.uid())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (
    id = (SELECT auth.uid())
    AND role = (SELECT private.current_user_role_raw())
    AND is_active = (SELECT private.current_user_is_active())
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY profiles_delete_authenticated
ON public.profiles
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.2 teacher_settings (reads own or superadmin; writes via server/superadmin)
CREATE POLICY teacher_settings_select_authenticated
ON public.teacher_settings
FOR SELECT
TO authenticated
USING (
  (teacher_id = (SELECT auth.uid()) AND (SELECT private.is_teacher()))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY teacher_settings_insert_authenticated
ON public.teacher_settings
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY teacher_settings_update_authenticated
ON public.teacher_settings
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY teacher_settings_delete_authenticated
ON public.teacher_settings
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.3 teacher_students (student reads own rows; teacher reads their own students; writes via server/superadmin)
CREATE POLICY teacher_students_select_authenticated
ON public.teacher_students
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (teacher_id = (SELECT auth.uid()) AND (SELECT private.is_teacher()))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY teacher_students_insert_authenticated
ON public.teacher_students
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY teacher_students_update_authenticated
ON public.teacher_students
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY teacher_students_delete_authenticated
ON public.teacher_students
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.4 code_attempts (server/superadmin only)
CREATE POLICY code_attempts_select_authenticated
ON public.code_attempts
FOR SELECT
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY code_attempts_insert_authenticated
ON public.code_attempts
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY code_attempts_update_authenticated
ON public.code_attempts
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY code_attempts_delete_authenticated
ON public.code_attempts
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.5 units
CREATE POLICY units_select_anon
ON public.units
FOR SELECT
TO anon
USING (status = 'published' AND is_public = true);

CREATE POLICY units_select_authenticated
ON public.units
FOR SELECT
TO authenticated
USING (
  status = 'published'
  OR (SELECT private.is_teacher())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY units_insert_authenticated
ON public.units
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY units_update_authenticated
ON public.units
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY units_delete_authenticated
ON public.units
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

-- 4.6 unit_prerequisites
CREATE POLICY unit_prerequisites_select_anon
ON public.unit_prerequisites
FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1
    FROM public.units AS u
    WHERE u.id = unit_prerequisites.unit_id
      AND u.status = 'published'
      AND u.is_public = true
  )
);

CREATE POLICY unit_prerequisites_select_authenticated
ON public.unit_prerequisites
FOR SELECT
TO authenticated
USING (
  (SELECT private.is_teacher())
  OR (SELECT private.is_superadmin())
  OR EXISTS (
    SELECT 1
    FROM public.units AS u
    WHERE u.id = unit_prerequisites.unit_id
      AND u.status = 'published'
  )
);

CREATE POLICY unit_prerequisites_insert_authenticated
ON public.unit_prerequisites
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY unit_prerequisites_update_authenticated
ON public.unit_prerequisites
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY unit_prerequisites_delete_authenticated
ON public.unit_prerequisites
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

-- 4.7 activities
CREATE POLICY activities_select_anon
ON public.activities
FOR SELECT
TO anon
USING (
  status = 'published'
  AND EXISTS (
    SELECT 1
    FROM public.units AS u
    WHERE u.id = activities.unit_id
      AND u.status = 'published'
      AND u.is_public = true
  )
);

CREATE POLICY activities_select_authenticated
ON public.activities
FOR SELECT
TO authenticated
USING (
  (SELECT private.is_teacher())
  OR (SELECT private.is_superadmin())
  OR (
    status = 'published'
    AND EXISTS (
      SELECT 1
      FROM public.units AS u
      WHERE u.id = activities.unit_id
        AND u.status = 'published'
    )
  )
);

CREATE POLICY activities_insert_authenticated
ON public.activities
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY activities_update_authenticated
ON public.activities
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY activities_delete_authenticated
ON public.activities
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

-- 4.8 questions, question_options, question_keys (ZERO access for anon/student)
CREATE POLICY questions_select_authenticated
ON public.questions
FOR SELECT
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY questions_insert_authenticated
ON public.questions
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY questions_update_authenticated
ON public.questions
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY questions_delete_authenticated
ON public.questions
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_options_select_authenticated
ON public.question_options
FOR SELECT
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_options_insert_authenticated
ON public.question_options
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_options_update_authenticated
ON public.question_options
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_options_delete_authenticated
ON public.question_options
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_keys_select_authenticated
ON public.question_keys
FOR SELECT
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_keys_insert_authenticated
ON public.question_keys
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_keys_update_authenticated
ON public.question_keys
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY question_keys_delete_authenticated
ON public.question_keys
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

-- 4.9 media_assets
CREATE POLICY media_assets_select_authenticated
ON public.media_assets
FOR SELECT
TO authenticated
USING (
  (SELECT private.is_teacher())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY media_assets_insert_authenticated
ON public.media_assets
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY media_assets_update_authenticated
ON public.media_assets
FOR UPDATE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY media_assets_delete_authenticated
ON public.media_assets
FOR DELETE
TO authenticated
USING (
  (SELECT private.teacher_can_edit_content())
  OR (SELECT private.is_superadmin())
);

-- 4.10 Learning progress tables (read own / active teacher / superadmin; write via server/superadmin)
CREATE POLICY activity_progress_select_authenticated
ON public.activity_progress
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY activity_progress_insert_authenticated
ON public.activity_progress
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY activity_progress_update_authenticated
ON public.activity_progress
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY activity_progress_delete_authenticated
ON public.activity_progress
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY attempts_select_authenticated
ON public.attempts
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY attempts_insert_authenticated
ON public.attempts
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY attempts_update_authenticated
ON public.attempts
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY attempts_delete_authenticated
ON public.attempts
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY attempt_questions_select_authenticated
ON public.attempt_questions
FOR SELECT
TO authenticated
USING ((SELECT private.can_read_attempt(attempt_id)));

CREATE POLICY attempt_questions_insert_authenticated
ON public.attempt_questions
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY attempt_questions_update_authenticated
ON public.attempt_questions
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY attempt_questions_delete_authenticated
ON public.attempt_questions
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY attempt_answers_select_authenticated
ON public.attempt_answers
FOR SELECT
TO authenticated
USING ((SELECT private.can_read_attempt(attempt_id)));

CREATE POLICY attempt_answers_insert_authenticated
ON public.attempt_answers
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY attempt_answers_update_authenticated
ON public.attempt_answers
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY attempt_answers_delete_authenticated
ON public.attempt_answers
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY unit_level_progress_select_authenticated
ON public.unit_level_progress
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY unit_level_progress_insert_authenticated
ON public.unit_level_progress
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY unit_level_progress_update_authenticated
ON public.unit_level_progress
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY unit_level_progress_delete_authenticated
ON public.unit_level_progress
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY xp_events_select_authenticated
ON public.xp_events
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY xp_events_insert_authenticated
ON public.xp_events
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY xp_events_update_authenticated
ON public.xp_events
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY xp_events_delete_authenticated
ON public.xp_events
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY study_days_select_authenticated
ON public.study_days
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY study_days_insert_authenticated
ON public.study_days
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY study_days_update_authenticated
ON public.study_days
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY study_days_delete_authenticated
ON public.study_days
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.11 level_unlocks
CREATE POLICY level_unlocks_select_authenticated
ON public.level_unlocks
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY level_unlocks_insert_authenticated
ON public.level_unlocks
FOR INSERT
TO authenticated
WITH CHECK (
  (
    (SELECT private.is_active_teacher_of(student_id))
    AND unlocked_by = (SELECT auth.uid())
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY level_unlocks_update_authenticated
ON public.level_unlocks
FOR UPDATE
TO authenticated
USING (
  (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (
    (SELECT private.is_active_teacher_of(student_id))
    AND unlocked_by = (SELECT auth.uid())
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY level_unlocks_delete_authenticated
ON public.level_unlocks
FOR DELETE
TO authenticated
USING (
  (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

-- 4.12 recommendations
CREATE POLICY recommendations_select_authenticated
ON public.recommendations
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY recommendations_insert_authenticated
ON public.recommendations
FOR INSERT
TO authenticated
WITH CHECK (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY recommendations_update_authenticated
ON public.recommendations
FOR UPDATE
TO authenticated
USING (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY recommendations_delete_authenticated
ON public.recommendations
FOR DELETE
TO authenticated
USING (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

-- 4.13 teacher_notes (strictly private to author teacher for active students only)
CREATE POLICY teacher_notes_select_authenticated
ON public.teacher_notes
FOR SELECT
TO authenticated
USING (
  teacher_id = (SELECT auth.uid())
  AND (SELECT private.is_active_teacher_of(student_id))
);

CREATE POLICY teacher_notes_insert_authenticated
ON public.teacher_notes
FOR INSERT
TO authenticated
WITH CHECK (
  teacher_id = (SELECT auth.uid())
  AND (SELECT private.is_active_teacher_of(student_id))
);

CREATE POLICY teacher_notes_update_authenticated
ON public.teacher_notes
FOR UPDATE
TO authenticated
USING (
  teacher_id = (SELECT auth.uid())
  AND (SELECT private.is_active_teacher_of(student_id))
)
WITH CHECK (
  teacher_id = (SELECT auth.uid())
  AND (SELECT private.is_active_teacher_of(student_id))
);

CREATE POLICY teacher_notes_delete_authenticated
ON public.teacher_notes
FOR DELETE
TO authenticated
USING (
  teacher_id = (SELECT auth.uid())
  AND (SELECT private.is_active_teacher_of(student_id))
);

-- 4.14 report_comments
CREATE POLICY report_comments_select_authenticated
ON public.report_comments
FOR SELECT
TO authenticated
USING (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY report_comments_insert_authenticated
ON public.report_comments
FOR INSERT
TO authenticated
WITH CHECK (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY report_comments_update_authenticated
ON public.report_comments
FOR UPDATE
TO authenticated
USING (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
)
WITH CHECK (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY report_comments_delete_authenticated
ON public.report_comments
FOR DELETE
TO authenticated
USING (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

-- 4.15 report_exports
CREATE POLICY report_exports_select_authenticated
ON public.report_exports
FOR SELECT
TO authenticated
USING (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY report_exports_insert_authenticated
ON public.report_exports
FOR INSERT
TO authenticated
WITH CHECK (
  (
    teacher_id = (SELECT auth.uid())
    AND (SELECT private.is_active_teacher_of(student_id))
  )
  OR (SELECT private.is_superadmin())
);

CREATE POLICY report_exports_update_authenticated
ON public.report_exports
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY report_exports_delete_authenticated
ON public.report_exports
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.16 import_jobs
CREATE POLICY import_jobs_select_authenticated
ON public.import_jobs
FOR SELECT
TO authenticated
USING (
  created_by = (SELECT auth.uid())
  OR (SELECT private.is_superadmin())
);

CREATE POLICY import_jobs_insert_authenticated
ON public.import_jobs
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY import_jobs_update_authenticated
ON public.import_jobs
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY import_jobs_delete_authenticated
ON public.import_jobs
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

-- 4.17 audit_log (superadmin only via RLS; server writes via service_role)
CREATE POLICY audit_log_select_authenticated
ON public.audit_log
FOR SELECT
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY audit_log_insert_authenticated
ON public.audit_log
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

-- 4.18 app_settings & heartbeat (superadmin only via RLS; /api/health uses service_role on server)
CREATE POLICY app_settings_select_authenticated
ON public.app_settings
FOR SELECT
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY app_settings_insert_authenticated
ON public.app_settings
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY app_settings_update_authenticated
ON public.app_settings
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY app_settings_delete_authenticated
ON public.app_settings
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY heartbeat_select_authenticated
ON public.heartbeat
FOR SELECT
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY heartbeat_insert_authenticated
ON public.heartbeat
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY heartbeat_update_authenticated
ON public.heartbeat
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY heartbeat_delete_authenticated
ON public.heartbeat
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));
