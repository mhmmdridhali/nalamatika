-- Fase 3 (MAN-05): Visibilitas Konten Guru (Privat vs Publik) & Atribusi Pembuat ("Dibuat oleh...")
-- Authority: _planning/Spec.md, _planning/rencana-perbaikan-ui-ux-v2.md (Fase 3), .agents/rules/nalamatika.md

-- 1. Skema units: tambah kolom visibility, backfill bab lama ke 'public', default baru 'private'
ALTER TABLE public.units
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private'
  CHECK (visibility IN ('private', 'public'));

UPDATE public.units
SET visibility = 'public'
WHERE visibility = 'private';

ALTER TABLE public.units
  ALTER COLUMN is_public SET DEFAULT false;

ALTER TABLE public.units
  DROP CONSTRAINT IF EXISTS chk_units_private_not_public_catalog;

ALTER TABLE public.units
  ADD CONSTRAINT chk_units_private_not_public_catalog
  CHECK (visibility = 'public' OR is_public = false);

CREATE INDEX IF NOT EXISTS idx_units_visibility_created_by
  ON public.units (visibility, created_by);

CREATE INDEX IF NOT EXISTS idx_units_status_visibility_public
  ON public.units (status, visibility, is_public);

-- 2. Atribusi created_by pada activities & questions + backfill dari unit induk
ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

UPDATE public.activities AS a
SET created_by = u.created_by
FROM public.units AS u
WHERE a.unit_id = u.id
  AND a.created_by IS NULL
  AND u.created_by IS NOT NULL;

UPDATE public.questions AS q
SET created_by = u.created_by
FROM public.units AS u
WHERE q.unit_id = u.id
  AND q.created_by IS NULL
  AND u.created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_activities_created_by
  ON public.activities (created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_questions_created_by
  ON public.questions (created_by)
  WHERE created_by IS NOT NULL;

-- Pastikan trigger QUIZ bawaan saat unit dibuat ikut mengisi created_by
CREATE OR REPLACE FUNCTION private.create_default_quiz_activities()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.activities (unit_id, kind, level, title, sort_order, est_minutes, status, created_by)
  VALUES
    (NEW.id, 'QUIZ', 'FND', 'Latihan Foundation · Dasar', 101, 15, 'draft', NEW.created_by),
    (NEW.id, 'QUIZ', 'APP', 'Latihan Application · Penerapan', 102, 15, 'draft', NEW.created_by),
    (NEW.id, 'QUIZ', 'ADV', 'Latihan Advanced · Lanjutan', 103, 20, 'draft', NEW.created_by),
    (NEW.id, 'QUIZ', 'MST', 'Tantangan Mastery · Penguasaan', 104, 25, 'draft', NEW.created_by)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$;

-- 3. Helper RLS di skema private (non-exposed, STABLE, SET search_path = '')
CREATE OR REPLACE FUNCTION private.student_active_teacher_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT ts.teacher_id
  FROM public.teacher_students AS ts
  WHERE ts.student_id = (SELECT auth.uid())
    AND ts.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.can_read_unit_authenticated(p_unit_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.units AS u
    WHERE u.id = p_unit_id
      AND (
        private.is_superadmin()
        OR (
          private.is_teacher()
          AND (
            u.visibility = 'public'
            OR u.created_by = (SELECT auth.uid())
          )
        )
        OR (
          NOT private.is_teacher()
          AND u.status = 'published'
          AND (
            u.visibility = 'public'
            OR (
              u.created_by IS NOT NULL
              AND u.created_by = private.student_active_teacher_id()
            )
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_edit_unit(p_unit_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.units AS u
    WHERE u.id = p_unit_id
      AND (
        private.is_superadmin()
        OR (
          private.teacher_can_edit_content()
          AND u.created_by = (SELECT auth.uid())
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_read_questions_for_unit(p_unit_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.units AS u
    WHERE u.id = p_unit_id
      AND (
        private.is_superadmin()
        OR (
          private.teacher_can_edit_content()
          AND (
            u.visibility = 'public'
            OR u.created_by = (SELECT auth.uid())
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_read_question(p_question_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.questions AS q
    JOIN public.units AS u ON u.id = q.unit_id
    WHERE q.id = p_question_id
      AND (
        private.is_superadmin()
        OR (
          private.teacher_can_edit_content()
          AND (
            u.visibility = 'public'
            OR u.created_by = (SELECT auth.uid())
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.can_edit_question(p_question_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.questions AS q
    JOIN public.units AS u ON u.id = q.unit_id
    WHERE q.id = p_question_id
      AND (
        private.is_superadmin()
        OR (
          private.teacher_can_edit_content()
          AND u.created_by = (SELECT auth.uid())
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION private.student_active_teacher_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_read_unit_authenticated(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_edit_unit(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_read_questions_for_unit(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_read_question(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_edit_question(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.student_active_teacher_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_read_unit_authenticated(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_edit_unit(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_read_questions_for_unit(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_read_question(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_edit_question(uuid) TO authenticated, service_role;

-- 4. Pembaruan Kebijakan RLS untuk units, unit_prerequisites, activities, questions, question_options, question_keys

-- 4.5 units
DROP POLICY IF EXISTS units_select_anon ON public.units;
DROP POLICY IF EXISTS units_select_authenticated ON public.units;
DROP POLICY IF EXISTS units_insert_authenticated ON public.units;
DROP POLICY IF EXISTS units_update_authenticated ON public.units;
DROP POLICY IF EXISTS units_delete_authenticated ON public.units;

CREATE POLICY units_select_anon
ON public.units
FOR SELECT
TO anon
USING (status = 'published' AND visibility = 'public' AND is_public = true);

CREATE POLICY units_select_authenticated
ON public.units
FOR SELECT
TO authenticated
USING (
  (SELECT private.is_superadmin())
  OR (
    (SELECT private.is_teacher())
    AND (
      visibility = 'public'
      OR created_by = (SELECT auth.uid())
    )
  )
  OR (
    NOT (SELECT private.is_teacher())
    AND status = 'published'
    AND (
      visibility = 'public'
      OR (
        created_by IS NOT NULL
        AND created_by = (SELECT private.student_active_teacher_id())
      )
    )
  )
);

CREATE POLICY units_insert_authenticated
ON public.units
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT private.is_superadmin())
  OR (
    (SELECT private.teacher_can_edit_content())
    AND created_by = (SELECT auth.uid())
  )
);

CREATE POLICY units_update_authenticated
ON public.units
FOR UPDATE
TO authenticated
USING (
  (SELECT private.is_superadmin())
  OR (
    (SELECT private.teacher_can_edit_content())
    AND created_by = (SELECT auth.uid())
  )
)
WITH CHECK (
  (SELECT private.is_superadmin())
  OR (
    (SELECT private.teacher_can_edit_content())
    AND created_by = (SELECT auth.uid())
  )
);

CREATE POLICY units_delete_authenticated
ON public.units
FOR DELETE
TO authenticated
USING (
  (SELECT private.is_superadmin())
  OR (
    (SELECT private.teacher_can_edit_content())
    AND created_by = (SELECT auth.uid())
  )
);

-- 4.6 unit_prerequisites
DROP POLICY IF EXISTS unit_prerequisites_select_anon ON public.unit_prerequisites;
DROP POLICY IF EXISTS unit_prerequisites_select_authenticated ON public.unit_prerequisites;
DROP POLICY IF EXISTS unit_prerequisites_insert_authenticated ON public.unit_prerequisites;
DROP POLICY IF EXISTS unit_prerequisites_update_authenticated ON public.unit_prerequisites;
DROP POLICY IF EXISTS unit_prerequisites_delete_authenticated ON public.unit_prerequisites;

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
      AND u.visibility = 'public'
      AND u.is_public = true
  )
);

CREATE POLICY unit_prerequisites_select_authenticated
ON public.unit_prerequisites
FOR SELECT
TO authenticated
USING ((SELECT private.can_read_unit_authenticated(unit_id)));

CREATE POLICY unit_prerequisites_insert_authenticated
ON public.unit_prerequisites
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.can_edit_unit(unit_id)));

CREATE POLICY unit_prerequisites_update_authenticated
ON public.unit_prerequisites
FOR UPDATE
TO authenticated
USING ((SELECT private.can_edit_unit(unit_id)))
WITH CHECK ((SELECT private.can_edit_unit(unit_id)));

CREATE POLICY unit_prerequisites_delete_authenticated
ON public.unit_prerequisites
FOR DELETE
TO authenticated
USING ((SELECT private.can_edit_unit(unit_id)));

-- 4.7 activities
DROP POLICY IF EXISTS activities_select_anon ON public.activities;
DROP POLICY IF EXISTS activities_select_authenticated ON public.activities;
DROP POLICY IF EXISTS activities_insert_authenticated ON public.activities;
DROP POLICY IF EXISTS activities_update_authenticated ON public.activities;
DROP POLICY IF EXISTS activities_delete_authenticated ON public.activities;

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
      AND u.visibility = 'public'
      AND u.is_public = true
  )
);

CREATE POLICY activities_select_authenticated
ON public.activities
FOR SELECT
TO authenticated
USING (
  (SELECT private.is_superadmin())
  OR (
    (SELECT private.can_read_unit_authenticated(unit_id))
    AND (
      (SELECT private.is_teacher())
      OR status = 'published'
    )
  )
);

CREATE POLICY activities_insert_authenticated
ON public.activities
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.can_edit_unit(unit_id)));

CREATE POLICY activities_update_authenticated
ON public.activities
FOR UPDATE
TO authenticated
USING ((SELECT private.can_edit_unit(unit_id)))
WITH CHECK ((SELECT private.can_edit_unit(unit_id)));

CREATE POLICY activities_delete_authenticated
ON public.activities
FOR DELETE
TO authenticated
USING ((SELECT private.can_edit_unit(unit_id)));

-- 4.8 questions, question_options, question_keys
DROP POLICY IF EXISTS questions_select_authenticated ON public.questions;
DROP POLICY IF EXISTS questions_insert_authenticated ON public.questions;
DROP POLICY IF EXISTS questions_update_authenticated ON public.questions;
DROP POLICY IF EXISTS questions_delete_authenticated ON public.questions;

CREATE POLICY questions_select_authenticated
ON public.questions
FOR SELECT
TO authenticated
USING ((SELECT private.can_read_questions_for_unit(unit_id)));

CREATE POLICY questions_insert_authenticated
ON public.questions
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.can_edit_unit(unit_id)));

CREATE POLICY questions_update_authenticated
ON public.questions
FOR UPDATE
TO authenticated
USING ((SELECT private.can_edit_unit(unit_id)))
WITH CHECK ((SELECT private.can_edit_unit(unit_id)));

CREATE POLICY questions_delete_authenticated
ON public.questions
FOR DELETE
TO authenticated
USING ((SELECT private.can_edit_unit(unit_id)));

DROP POLICY IF EXISTS question_options_select_authenticated ON public.question_options;
DROP POLICY IF EXISTS question_options_insert_authenticated ON public.question_options;
DROP POLICY IF EXISTS question_options_update_authenticated ON public.question_options;
DROP POLICY IF EXISTS question_options_delete_authenticated ON public.question_options;

CREATE POLICY question_options_select_authenticated
ON public.question_options
FOR SELECT
TO authenticated
USING ((SELECT private.can_read_question(question_id)));

CREATE POLICY question_options_insert_authenticated
ON public.question_options
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.can_edit_question(question_id)));

CREATE POLICY question_options_update_authenticated
ON public.question_options
FOR UPDATE
TO authenticated
USING ((SELECT private.can_edit_question(question_id)))
WITH CHECK ((SELECT private.can_edit_question(question_id)));

CREATE POLICY question_options_delete_authenticated
ON public.question_options
FOR DELETE
TO authenticated
USING ((SELECT private.can_edit_question(question_id)));

DROP POLICY IF EXISTS question_keys_select_authenticated ON public.question_keys;
DROP POLICY IF EXISTS question_keys_insert_authenticated ON public.question_keys;
DROP POLICY IF EXISTS question_keys_update_authenticated ON public.question_keys;
DROP POLICY IF EXISTS question_keys_delete_authenticated ON public.question_keys;

CREATE POLICY question_keys_select_authenticated
ON public.question_keys
FOR SELECT
TO authenticated
USING ((SELECT private.can_read_question(question_id)));

CREATE POLICY question_keys_insert_authenticated
ON public.question_keys
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.can_edit_question(question_id)));

CREATE POLICY question_keys_update_authenticated
ON public.question_keys
FOR UPDATE
TO authenticated
USING ((SELECT private.can_edit_question(question_id)))
WITH CHECK ((SELECT private.can_edit_question(question_id)));

CREATE POLICY question_keys_delete_authenticated
ON public.question_keys
FOR DELETE
TO authenticated
USING ((SELECT private.can_edit_question(question_id)));

-- 5. Perbarui commit_content_import agar unit baru default Privat, isi created_by, dan cegah impor ke bab guru lain
CREATE OR REPLACE FUNCTION public.commit_content_import(
  p_actor_id uuid,
  p_source public.import_source,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_unit jsonb;
  v_act jsonb;
  v_q jsonb;
  v_opt jsonb;
  v_code text;
  v_unit_id uuid;
  v_unit_created_by uuid;
  v_actor_role public.user_role;
  v_visibility text;
  v_is_public boolean;
  v_quiz_id uuid;
  v_question_id uuid;
  v_opt_id uuid;
  v_job_id uuid;
  v_next_unit_sort integer;
  v_next_act_sort integer;
  v_next_q_sort integer;
  v_opt_idx integer;
  v_opt_count integer;
  v_q_type public.question_type;
  v_q_level public.mastery_level;
  v_act_kind public.activity_kind;
  v_correct_option_ids uuid[];
  v_tags text[];
  v_units_created integer := 0;
  v_units_reused integer := 0;
  v_activities_created integer := 0;
  v_questions_created integer := 0;
  v_summary jsonb;
BEGIN
  IF p_actor_id IS NULL THEN
    RAISE EXCEPTION 'Actor ID wajib diisi untuk impor konten.';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Payload impor konten harus berupa objek JSON.';
  END IF;

  SELECT p.role INTO v_actor_role
  FROM public.profiles AS p
  WHERE p.id = p_actor_id
  LIMIT 1;

  -- Process units (new units default to private + draft; reusing existing units checks ownership)
  FOR v_unit IN
    SELECT value FROM jsonb_array_elements(coalesce(p_payload -> 'units', '[]'::jsonb))
  LOOP
    v_code := upper(trim(coalesce(v_unit ->> 'code', '')));
    IF v_code = '' THEN
      RAISE EXCEPTION 'Kode unit pada payload impor tidak boleh kosong.';
    END IF;

    SELECT u.id, u.created_by INTO v_unit_id, v_unit_created_by
    FROM public.units AS u
    WHERE upper(u.code) = v_code
    LIMIT 1;

    IF v_unit_id IS NULL THEN
      SELECT coalesce(max(u.sort_order), 0) + 1
      INTO v_next_unit_sort
      FROM public.units AS u;

      v_visibility := CASE
        WHEN lower(trim(coalesce(v_unit ->> 'visibility', ''))) = 'public' THEN 'public'
        ELSE 'private'
      END;
      v_is_public := CASE
        WHEN v_visibility = 'public' THEN coalesce((v_unit ->> 'is_public')::boolean, false)
        ELSE false
      END;

      INSERT INTO public.units (
        code,
        grade,
        track,
        title,
        summary,
        learning_objectives,
        est_minutes,
        sort_order,
        status,
        visibility,
        is_public,
        year_label,
        created_by
      )
      VALUES (
        v_code,
        coalesce((v_unit ->> 'grade')::smallint, 10),
        coalesce(nullif(trim(v_unit ->> 'track'), '')::public.learning_track, 'REG'::public.learning_track),
        coalesce(nullif(trim(v_unit ->> 'title'), ''), 'Unit ' || v_code),
        coalesce(trim(v_unit ->> 'summary'), ''),
        coalesce(v_unit -> 'learning_objectives', '[]'::jsonb),
        greatest(5, coalesce((v_unit ->> 'est_minutes')::integer, 30)),
        v_next_unit_sort,
        'draft'::public.content_status,
        v_visibility,
        v_is_public,
        CASE
          WHEN nullif(trim(v_unit ->> 'year_label'), '') IS NOT NULL
          THEN (v_unit ->> 'year_label')::smallint
          ELSE NULL
        END,
        p_actor_id
      )
      RETURNING id INTO v_unit_id;

      v_units_created := v_units_created + 1;
    ELSE
      IF v_actor_role IS DISTINCT FROM 'superadmin'::public.user_role
        AND v_unit_created_by IS DISTINCT FROM p_actor_id THEN
        RAISE EXCEPTION 'Anda tidak memiliki izin mengimpor ke bab "%" milik guru lain.', v_code;
      END IF;
      v_units_reused := v_units_reused + 1;
    END IF;
  END LOOP;

  -- Process non-QUIZ activities (always inserted as draft with actor created_by)
  FOR v_act IN
    SELECT value FROM jsonb_array_elements(coalesce(p_payload -> 'activities', '[]'::jsonb))
  LOOP
    v_code := upper(trim(coalesce(v_act ->> 'unit_code', '')));
    SELECT u.id, u.created_by INTO v_unit_id, v_unit_created_by
    FROM public.units AS u
    WHERE upper(u.code) = v_code
    LIMIT 1;

    IF v_unit_id IS NULL THEN
      RAISE EXCEPTION 'Unit "%" tidak ditemukan saat mengimpor aktivitas.', v_code;
    END IF;

    IF v_actor_role IS DISTINCT FROM 'superadmin'::public.user_role
      AND v_unit_created_by IS DISTINCT FROM p_actor_id THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin menambah aktivitas ke bab "%" milik guru lain.', v_code;
    END IF;

    v_act_kind := (v_act ->> 'kind')::public.activity_kind;
    IF v_act_kind = 'QUIZ'::public.activity_kind THEN
      RAISE EXCEPTION 'Aktivitas QUIZ dikelola otomatis per level dan tidak diimpor langsung.';
    END IF;

    SELECT coalesce(max(a.sort_order), 0) + 1
    INTO v_next_act_sort
    FROM public.activities AS a
    WHERE a.unit_id = v_unit_id
      AND a.kind <> 'QUIZ'::public.activity_kind;

    INSERT INTO public.activities (
      unit_id,
      subunit_code,
      kind,
      level,
      title,
      sort_order,
      est_minutes,
      content_json,
      content_schema_version,
      widget_key,
      video_url,
      status,
      created_by
    )
    VALUES (
      v_unit_id,
      nullif(trim(v_act ->> 'subunit_code'), ''),
      v_act_kind,
      NULL,
      coalesce(nullif(trim(v_act ->> 'title'), ''), 'Aktivitas Baru'),
      v_next_act_sort,
      greatest(1, coalesce((v_act ->> 'est_minutes')::integer, 10)),
      CASE WHEN v_act ? 'content_json' THEN v_act -> 'content_json' ELSE NULL END,
      1,
      nullif(trim(v_act ->> 'widget_key'), ''),
      nullif(trim(v_act ->> 'video_url'), ''),
      'draft'::public.content_status,
      p_actor_id
    );

    v_activities_created := v_activities_created + 1;
  END LOOP;

  -- Process questions into each unit's QUIZ activity per level
  FOR v_q IN
    SELECT value FROM jsonb_array_elements(coalesce(p_payload -> 'questions', '[]'::jsonb))
  LOOP
    v_code := upper(trim(coalesce(v_q ->> 'unit_code', '')));
    SELECT u.id, u.created_by INTO v_unit_id, v_unit_created_by
    FROM public.units AS u
    WHERE upper(u.code) = v_code
    LIMIT 1;

    IF v_unit_id IS NULL THEN
      RAISE EXCEPTION 'Unit "%" tidak ditemukan saat mengimpor soal.', v_code;
    END IF;

    IF v_actor_role IS DISTINCT FROM 'superadmin'::public.user_role
      AND v_unit_created_by IS DISTINCT FROM p_actor_id THEN
      RAISE EXCEPTION 'Anda tidak memiliki izin menambah soal ke bab "%" milik guru lain.', v_code;
    END IF;

    v_q_level := (v_q ->> 'level')::public.mastery_level;
    v_q_type := (v_q ->> 'type')::public.question_type;

    SELECT a.id INTO v_quiz_id
    FROM public.activities AS a
    WHERE a.unit_id = v_unit_id
      AND a.kind = 'QUIZ'::public.activity_kind
      AND a.level = v_q_level
    LIMIT 1;

    IF v_quiz_id IS NULL THEN
      RAISE EXCEPTION 'Aktivitas QUIZ untuk unit "%" level "%" tidak ditemukan.', v_code, v_q_level;
    END IF;

    SELECT coalesce(max(q.sort_order), 0) + 1
    INTO v_next_q_sort
    FROM public.questions AS q
    WHERE q.activity_id = v_quiz_id;

    SELECT coalesce(array_agg(elem), '{}'::text[])
    INTO v_tags
    FROM jsonb_array_elements_text(coalesce(v_q -> 'tags', '[]'::jsonb)) AS elem;

    INSERT INTO public.questions (
      unit_id,
      activity_id,
      level,
      type,
      stem_json,
      max_points,
      partial_credit,
      shuffle_options,
      tags,
      status,
      sort_order,
      created_by
    )
    VALUES (
      v_unit_id,
      v_quiz_id,
      v_q_level,
      v_q_type,
      v_q -> 'stem_json',
      greatest(0, coalesce((v_q ->> 'max_points')::numeric, 1)),
      coalesce((v_q ->> 'partial_credit')::boolean, false),
      coalesce((v_q ->> 'shuffle_options')::boolean, true),
      v_tags,
      'draft'::public.content_status,
      v_next_q_sort,
      p_actor_id
    )
    RETURNING id INTO v_question_id;

    v_correct_option_ids := ARRAY[]::uuid[];
    v_opt_count := coalesce(jsonb_array_length(v_q -> 'options'), 0);

    IF v_opt_count > 0 THEN
      FOR v_opt_idx IN 0 .. (v_opt_count - 1) LOOP
        v_opt := (v_q -> 'options') -> v_opt_idx;

        INSERT INTO public.question_options (
          question_id,
          sort_order,
          content_json
        )
        VALUES (
          v_question_id,
          v_opt_idx + 1,
          v_opt -> 'content_json'
        )
        RETURNING id INTO v_opt_id;

        IF coalesce((v_opt ->> 'is_correct')::boolean, false) THEN
          v_correct_option_ids := array_append(v_correct_option_ids, v_opt_id);
        END IF;
      END LOOP;
    END IF;

    INSERT INTO public.question_keys (
      question_id,
      correct_option_ids,
      answer_spec,
      option_meta,
      explanation_json,
      hint_json,
      rubric_json
    )
    VALUES (
      v_question_id,
      CASE
        WHEN v_q_type IN ('mcq'::public.question_type, 'mcq_complex'::public.question_type)
        THEN v_correct_option_ids
        ELSE NULL
      END,
      CASE
        WHEN v_q ? 'answer_spec' AND v_q -> 'answer_spec' <> 'null'::jsonb
        THEN v_q -> 'answer_spec'
        ELSE NULL
      END,
      NULL,
      CASE
        WHEN v_q ? 'explanation_json' AND v_q -> 'explanation_json' <> 'null'::jsonb
        THEN v_q -> 'explanation_json'
        ELSE NULL
      END,
      CASE
        WHEN v_q ? 'hint_json' AND v_q -> 'hint_json' <> 'null'::jsonb
        THEN v_q -> 'hint_json'
        ELSE NULL
      END,
      CASE
        WHEN v_q ? 'rubric_json' AND v_q -> 'rubric_json' <> 'null'::jsonb
        THEN v_q -> 'rubric_json'
        ELSE NULL
      END
    );

    v_questions_created := v_questions_created + 1;
  END LOOP;

  v_summary := jsonb_build_object(
    'unitsCreated', v_units_created,
    'unitsReused', v_units_reused,
    'activitiesCreated', v_activities_created,
    'questionsCreated', v_questions_created
  );

  INSERT INTO public.import_jobs (
    created_by,
    source,
    status,
    summary,
    errors
  )
  VALUES (
    p_actor_id,
    p_source,
    'committed'::public.import_job_status,
    v_summary,
    '[]'::jsonb
  )
  RETURNING id INTO v_job_id;

  INSERT INTO public.audit_log (
    actor_id,
    action,
    entity,
    entity_id,
    meta
  )
  VALUES (
    p_actor_id,
    'content_imported',
    'import_jobs',
    v_job_id::text,
    v_summary || jsonb_build_object('source', p_source::text)
  );

  RETURN v_summary || jsonb_build_object('jobId', v_job_id);
END;
$$;

REVOKE ALL ON FUNCTION public.commit_content_import(uuid, public.import_source, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_content_import(uuid, public.import_source, jsonb) TO service_role;
