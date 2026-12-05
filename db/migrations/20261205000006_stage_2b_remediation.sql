-- Stage 2B: Student Wrong-Answer Remediation (Remediasi Soal Salah)
-- Adds remediation_sessions and remediation_answers with strict RLS & zero leakage.

CREATE TABLE public.remediation_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  status public.attempt_status NOT NULL DEFAULT 'in_progress',
  question_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_questions integer NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
  resolved_count integer NOT NULL DEFAULT 0 CHECK (resolved_count >= 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_remediation_sessions_student_in_progress
  ON public.remediation_sessions (student_id)
  WHERE status = 'in_progress';

CREATE INDEX idx_remediation_sessions_student_started
  ON public.remediation_sessions (student_id, started_at DESC);

CREATE INDEX idx_remediation_sessions_unit_id
  ON public.remediation_sessions (unit_id)
  WHERE unit_id IS NOT NULL;

CREATE TRIGGER trg_remediation_sessions_updated_at
  BEFORE UPDATE ON public.remediation_sessions
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.remediation_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.remediation_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  response jsonb NOT NULL,
  is_correct boolean NOT NULL,
  points_awarded numeric(6, 2) NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  error_type public.error_type,
  answered_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_remediation_answers_session_question UNIQUE (session_id, question_id)
);

CREATE INDEX idx_remediation_answers_session_id
  ON public.remediation_answers (session_id);

CREATE INDEX idx_remediation_answers_student_question_time
  ON public.remediation_answers (student_id, question_id, answered_at DESC);

CREATE INDEX idx_remediation_answers_question_id
  ON public.remediation_answers (question_id);

CREATE TRIGGER trg_remediation_answers_updated_at
  BEFORE UPDATE ON public.remediation_answers
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Grants & RLS (server-managed writes, student/active-teacher/superadmin read-only)
REVOKE ALL ON public.remediation_sessions, public.remediation_answers FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.remediation_sessions, public.remediation_answers TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.remediation_sessions, public.remediation_answers TO authenticated;

ALTER TABLE public.remediation_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remediation_answers ENABLE ROW LEVEL SECURITY;

CREATE POLICY remediation_sessions_select_authenticated
ON public.remediation_sessions
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY remediation_sessions_insert_authenticated
ON public.remediation_sessions
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY remediation_sessions_update_authenticated
ON public.remediation_sessions
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY remediation_sessions_delete_authenticated
ON public.remediation_sessions
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));

CREATE POLICY remediation_answers_select_authenticated
ON public.remediation_answers
FOR SELECT
TO authenticated
USING (
  student_id = (SELECT auth.uid())
  OR (SELECT private.is_active_teacher_of(student_id))
  OR (SELECT private.is_superadmin())
);

CREATE POLICY remediation_answers_insert_authenticated
ON public.remediation_answers
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY remediation_answers_update_authenticated
ON public.remediation_answers
FOR UPDATE
TO authenticated
USING ((SELECT private.is_superadmin()))
WITH CHECK ((SELECT private.is_superadmin()));

CREATE POLICY remediation_answers_delete_authenticated
ON public.remediation_answers
FOR DELETE
TO authenticated
USING ((SELECT private.is_superadmin()));
