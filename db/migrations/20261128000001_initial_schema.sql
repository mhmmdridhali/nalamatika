-- Milestone M1: Initial Postgres Schema, Enums, Indexes, and Triggers for Nalamatika
-- Authority: PRD.md (section 7), Spec.md (sections 3, 5.3, D-01..D-15), .agents/rules/nalamatika.md

-- 1. Non-exposed schema for security-definer RLS helpers and internal triggers
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

-- 2. Domain Enums
CREATE TYPE public.user_role AS ENUM ('pending', 'student', 'teacher', 'superadmin');
CREATE TYPE public.teacher_student_status AS ENUM ('active', 'removed');
CREATE TYPE public.learning_track AS ENUM ('REG', 'LANJUT', 'TKA', 'UTBK');
CREATE TYPE public.content_status AS ENUM ('draft', 'verified', 'published');
CREATE TYPE public.activity_kind AS ENUM ('MAT', 'EX', 'VID', 'QUIZ', 'REF');
CREATE TYPE public.mastery_level AS ENUM ('FND', 'APP', 'ADV', 'MST');
CREATE TYPE public.question_type AS ENUM ('mcq', 'mcq_complex', 'short_answer', 'essay');
CREATE TYPE public.error_type AS ENUM ('concept', 'procedure', 'calculation', 'interpretation', 'strategy');
CREATE TYPE public.activity_progress_status AS ENUM ('completed');
CREATE TYPE public.attempt_status AS ENUM ('in_progress', 'finished', 'abandoned');
CREATE TYPE public.feedback_mode AS ENUM ('immediate', 'deferred');
CREATE TYPE public.review_status AS ENUM ('na', 'pending', 'reviewed');
CREATE TYPE public.unit_level_status AS ENUM ('not_started', 'in_progress', 'achieved');
CREATE TYPE public.xp_event_kind AS ENUM ('correct_answer', 'material_completed', 'session_completed', 'level_achieved');
CREATE TYPE public.import_source AS ENUM ('text', 'csv', 'xlsx');
CREATE TYPE public.import_job_status AS ENUM ('validated', 'committed', 'failed');

-- 3. Generic updated_at trigger function
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 4. Tables — 7.1 Users and Access
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role public.user_role NOT NULL DEFAULT 'pending',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role_active ON public.profiles (role, is_active);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.teacher_settings (
  teacher_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_code text NOT NULL UNIQUE CHECK (
    char_length(invite_code) = 8
    AND invite_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'
  ),
  invite_enabled boolean NOT NULL DEFAULT true,
  code_rotated_at timestamptz,
  can_edit_content boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_teacher_settings_updated_at
  BEFORE UPDATE ON public.teacher_settings
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.teacher_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  status public.teacher_student_status NOT NULL DEFAULT 'active',
  joined_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_teacher_students_distinct CHECK (student_id <> teacher_id),
  CONSTRAINT chk_teacher_students_removed_at CHECK (
    (status = 'active' AND removed_at IS NULL)
    OR (status = 'removed' AND removed_at IS NOT NULL)
  )
);

-- One active teacher per student while preserving historical 'removed' rows
CREATE UNIQUE INDEX uq_teacher_students_active
  ON public.teacher_students (student_id)
  WHERE status = 'active';

CREATE INDEX idx_teacher_students_teacher_status ON public.teacher_students (teacher_id, status);
CREATE INDEX idx_teacher_students_student_status ON public.teacher_students (student_id, status);

CREATE TABLE public.code_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ip_hash text NOT NULL,
  success boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_code_attempts_user_created ON public.code_attempts (user_id, created_at DESC);
CREATE INDEX idx_code_attempts_ip_created ON public.code_attempts (ip_hash, created_at DESC);

-- 5. Tables — 7.2 Curriculum and Content
CREATE TABLE public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  grade smallint NOT NULL CHECK (grade IN (10, 11, 12)),
  track public.learning_track NOT NULL DEFAULT 'REG',
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  learning_objectives jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (
    jsonb_typeof(learning_objectives) = 'array'
  ),
  est_minutes integer NOT NULL DEFAULT 30 CHECK (est_minutes > 0),
  sort_order integer NOT NULL DEFAULT 0,
  status public.content_status NOT NULL DEFAULT 'draft',
  is_public boolean NOT NULL DEFAULT true,
  year_label smallint CHECK (year_label IS NULL OR (year_label BETWEEN 2020 AND 2100)),
  legacy_ref text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_units_track_grade_sort ON public.units (track, grade, sort_order);
CREATE INDEX idx_units_status_public ON public.units (status, is_public);
CREATE INDEX idx_units_created_by ON public.units (created_by);
CREATE INDEX idx_units_verified_by ON public.units (verified_by);

CREATE TRIGGER trg_units_updated_at
  BEFORE UPDATE ON public.units
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.unit_prerequisites (
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  requires_unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (unit_id, requires_unit_id),
  CONSTRAINT chk_unit_prerequisites_not_self CHECK (unit_id <> requires_unit_id)
);

CREATE INDEX idx_unit_prerequisites_requires_unit_id ON public.unit_prerequisites (requires_unit_id);

CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  subunit_code text,
  kind public.activity_kind NOT NULL,
  level public.mastery_level,
  title text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  est_minutes integer NOT NULL DEFAULT 10 CHECK (est_minutes > 0),
  content_json jsonb,
  content_schema_version integer NOT NULL DEFAULT 1,
  widget_key text,
  video_url text,
  status public.content_status NOT NULL DEFAULT 'draft',
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  legacy_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_activities_quiz_requires_level CHECK (kind <> 'QUIZ' OR level IS NOT NULL)
);

CREATE UNIQUE INDEX uq_activities_unit_quiz_level
  ON public.activities (unit_id, level)
  WHERE kind = 'QUIZ';

CREATE INDEX idx_activities_unit_sort ON public.activities (unit_id, sort_order);
CREATE INDEX idx_activities_unit_status ON public.activities (unit_id, status);
CREATE INDEX idx_activities_verified_by ON public.activities (verified_by);

CREATE TRIGGER trg_activities_updated_at
  BEFORE UPDATE ON public.activities
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  level public.mastery_level NOT NULL,
  type public.question_type NOT NULL,
  stem_json jsonb NOT NULL,
  max_points numeric(6, 2) NOT NULL DEFAULT 1 CHECK (max_points >= 0),
  partial_credit boolean NOT NULL DEFAULT false,
  shuffle_options boolean NOT NULL DEFAULT true,
  tags text[] NOT NULL DEFAULT '{}'::text[],
  status public.content_status NOT NULL DEFAULT 'draft',
  sort_order integer NOT NULL DEFAULT 0,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  legacy_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_questions_activity_status_sort ON public.questions (activity_id, status, sort_order);
CREATE INDEX idx_questions_unit_level_status ON public.questions (unit_id, level, status);
CREATE INDEX idx_questions_tags_gin ON public.questions USING gin (tags);
CREATE INDEX idx_questions_verified_by ON public.questions (verified_by);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.question_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  content_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_question_options_question_sort ON public.question_options (question_id, sort_order);

CREATE TRIGGER trg_question_options_updated_at
  BEFORE UPDATE ON public.question_options
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- Answer keys are strictly separated from question_options and unreadable by students/anon
CREATE TABLE public.question_keys (
  question_id uuid PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_option_ids uuid[],
  answer_spec jsonb,
  option_meta jsonb,
  explanation_json jsonb,
  hint_json jsonb,
  rubric_json jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_question_keys_updated_at
  BEFORE UPDATE ON public.question_keys
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'supabase',
  bucket text NOT NULL,
  path text NOT NULL,
  mime text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 2097152),
  alt_text text NOT NULL DEFAULT '',
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_media_assets_location UNIQUE (provider, bucket, path)
);

CREATE INDEX idx_media_assets_uploaded_by ON public.media_assets (uploaded_by);

-- 6. Tables — 7.3 Learning Activity and Progress
CREATE TABLE public.activity_progress (
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  status public.activity_progress_status NOT NULL DEFAULT 'completed',
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, activity_id)
);

CREATE INDEX idx_activity_progress_activity_id ON public.activity_progress (activity_id);

CREATE TABLE public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  level public.mastery_level NOT NULL,
  status public.attempt_status NOT NULL DEFAULT 'in_progress',
  feedback_mode public.feedback_mode NOT NULL DEFAULT 'immediate',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  score_points numeric(8, 2) NOT NULL DEFAULT 0 CHECK (score_points >= 0),
  max_points numeric(8, 2) NOT NULL DEFAULT 0 CHECK (max_points >= 0),
  score_pct numeric(5, 2) NOT NULL DEFAULT 0 CHECK (score_pct >= 0 AND score_pct <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_attempts_student_activity_in_progress
  ON public.attempts (student_id, activity_id)
  WHERE status = 'in_progress';

CREATE INDEX idx_attempts_student_activity_status ON public.attempts (student_id, activity_id, status);
CREATE INDEX idx_attempts_student_unit_level ON public.attempts (student_id, unit_id, level);
CREATE INDEX idx_attempts_student_started ON public.attempts (student_id, started_at DESC);
CREATE INDEX idx_attempts_activity_id ON public.attempts (activity_id);
CREATE INDEX idx_attempts_unit_id ON public.attempts (unit_id);

CREATE TRIGGER trg_attempts_updated_at
  BEFORE UPDATE ON public.attempts
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.attempt_questions (
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 1),
  option_order jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, question_id),
  CONSTRAINT uq_attempt_questions_position UNIQUE (attempt_id, position)
);

CREATE INDEX idx_attempt_questions_question_id ON public.attempt_questions (question_id);

CREATE TABLE public.attempt_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  response jsonb NOT NULL,
  is_correct boolean,
  points_awarded numeric(6, 2) NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  error_type public.error_type,
  answered_at timestamptz NOT NULL DEFAULT now(),
  review_status public.review_status NOT NULL DEFAULT 'na',
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_score smallint CHECK (review_score IS NULL OR review_score BETWEEN 1 AND 3),
  review_comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_attempt_answers_attempt_question UNIQUE (attempt_id, question_id)
);

CREATE INDEX idx_attempt_answers_attempt_id ON public.attempt_answers (attempt_id);
CREATE INDEX idx_attempt_answers_question_id ON public.attempt_answers (question_id);
CREATE INDEX idx_attempt_answers_reviewer_id ON public.attempt_answers (reviewer_id);
CREATE INDEX idx_attempt_answers_pending_review
  ON public.attempt_answers (review_status)
  WHERE review_status = 'pending';

CREATE TRIGGER trg_attempt_answers_updated_at
  BEFORE UPDATE ON public.attempt_answers
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.unit_level_progress (
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  level public.mastery_level NOT NULL,
  best_score_pct numeric(5, 2) NOT NULL DEFAULT 0 CHECK (best_score_pct >= 0 AND best_score_pct <= 100),
  last_score_pct numeric(5, 2) NOT NULL DEFAULT 0 CHECK (last_score_pct >= 0 AND last_score_pct <= 100),
  attempts_count integer NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
  status public.unit_level_status NOT NULL DEFAULT 'not_started',
  achieved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, unit_id, level)
);

CREATE INDEX idx_unit_level_progress_unit_id ON public.unit_level_progress (unit_id);

CREATE TRIGGER trg_unit_level_progress_updated_at
  BEFORE UPDATE ON public.unit_level_progress
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.level_unlocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  level public.mastery_level NOT NULL,
  unlocked_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_level_unlocks_student_unit_level UNIQUE (student_id, unit_id, level)
);

CREATE INDEX idx_level_unlocks_student_id ON public.level_unlocks (student_id);
CREATE INDEX idx_level_unlocks_unit_id ON public.level_unlocks (unit_id);
CREATE INDEX idx_level_unlocks_unlocked_by ON public.level_unlocks (unlocked_by);

CREATE TABLE public.xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind public.xp_event_kind NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  ref_type text NOT NULL,
  ref_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_xp_events_idempotent UNIQUE (student_id, kind, ref_id)
);

CREATE INDEX idx_xp_events_student_created ON public.xp_events (student_id, created_at DESC);

CREATE TABLE public.study_days (
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  activities_completed integer NOT NULL DEFAULT 1 CHECK (activities_completed >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, day)
);

CREATE TRIGGER trg_study_days_updated_at
  BEFORE UPDATE ON public.study_days
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

-- 7. Tables — 7.4 Guidance, Reports, and Operational
CREATE TABLE public.recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  level public.mastery_level,
  note text NOT NULL DEFAULT '',
  done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_recommendations_student_done ON public.recommendations (student_id, done_at);
CREATE INDEX idx_recommendations_teacher_student ON public.recommendations (teacher_id, student_id);
CREATE INDEX idx_recommendations_unit_id ON public.recommendations (unit_id);

CREATE TRIGGER trg_recommendations_updated_at
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.teacher_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_teacher_notes_teacher_student ON public.teacher_notes (teacher_id, student_id);
CREATE INDEX idx_teacher_notes_student_id ON public.teacher_notes (student_id);

CREATE TRIGGER trg_teacher_notes_updated_at
  BEFORE UPDATE ON public.teacher_notes
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.report_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_report_comments_period CHECK (period_end >= period_start)
);

CREATE INDEX idx_report_comments_teacher_student ON public.report_comments (teacher_id, student_id);
CREATE INDEX idx_report_comments_student_id ON public.report_comments (student_id);

CREATE TRIGGER trg_report_comments_updated_at
  BEFORE UPDATE ON public.report_comments
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.report_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_report_exports_period CHECK (period_end >= period_start)
);

CREATE INDEX idx_report_exports_teacher_generated ON public.report_exports (teacher_id, generated_at DESC);
CREATE INDEX idx_report_exports_student_id ON public.report_exports (student_id);

CREATE TABLE public.import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  source public.import_source NOT NULL,
  status public.import_job_status NOT NULL,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_import_jobs_created_by_created ON public.import_jobs (created_by, created_at DESC);

CREATE TRIGGER trg_import_jobs_updated_at
  BEFORE UPDATE ON public.import_jobs
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_log_actor_created ON public.audit_log (actor_id, created_at DESC);
CREATE INDEX idx_audit_log_entity ON public.audit_log (entity, entity_id);
CREATE INDEX idx_audit_log_created_at ON public.audit_log (created_at DESC);

CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.heartbeat (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  beat_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Auth & Domain Triggers (in non-exposed private schema)

-- FR-AUTH-2: Auto-create profile with role = 'pending' regardless of user_metadata claims
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text;
  v_full_name text;
BEGIN
  v_email := coalesce(NEW.email, '');
  v_full_name := coalesce(
    nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(v_email, '@', 1), ''),
    ''
  );

  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (NEW.id, v_email, v_full_name, 'pending', true)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();

-- Keep profile email synchronized when auth.users.email changes
CREATE OR REPLACE FUNCTION private.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.profiles
  SET email = coalesce(NEW.email, '')
  WHERE id = NEW.id
    AND email IS DISTINCT FROM coalesce(NEW.email, '');

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_profile_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.sync_profile_email();

-- PRD 7.2: Automatically create one QUIZ activity per mastery level whenever a unit is created
CREATE OR REPLACE FUNCTION private.create_default_quiz_activities()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.activities (unit_id, kind, level, title, sort_order, est_minutes, status)
  VALUES
    (NEW.id, 'QUIZ', 'FND', 'Latihan Foundation · Dasar', 101, 15, 'draft'),
    (NEW.id, 'QUIZ', 'APP', 'Latihan Application · Penerapan', 102, 15, 'draft'),
    (NEW.id, 'QUIZ', 'ADV', 'Latihan Advanced · Lanjutan', 103, 20, 'draft'),
    (NEW.id, 'QUIZ', 'MST', 'Tantangan Mastery · Penguasaan', 104, 25, 'draft')
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.create_default_quiz_activities() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_unit_created_create_quizzes
  AFTER INSERT ON public.units
  FOR EACH ROW
  EXECUTE FUNCTION private.create_default_quiz_activities();
