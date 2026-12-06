-- Milestone M1: Isolated Database & Row Level Security (RLS) Verification Suite
-- Runs inside a transaction and rolls back cleanly at the end.
-- Guarded by scripts/run-rls-tests.mjs so it NEVER runs against cloud production.

BEGIN;

DO $$
DECLARE
  -- Test identities
  v_pending_id uuid := '11111111-1111-4111-8111-111111111101';
  v_student1_id uuid := '11111111-1111-4111-8111-111111111102';
  v_student2_id uuid := '11111111-1111-4111-8111-111111111103';
  v_teacher1_id uuid := '11111111-1111-4111-8111-111111111104';
  v_teacher2_id uuid := '11111111-1111-4111-8111-111111111105';
  v_superadmin_id uuid := '11111111-1111-4111-8111-111111111106';

  -- Fixture entity IDs
  v_unit_x01_id uuid;
  v_unit_x02_id uuid;
  v_unit_x03_id uuid;
  v_act_x01_quiz_id uuid;
  v_act_x01_mat_id uuid;
  v_act_x02_mat_id uuid;
  v_act_x03_mat_id uuid;
  v_question1_id uuid := '22222222-2222-4222-8222-222222222201';
  v_opt1_id uuid := '33333333-3333-4333-8333-333333333301';
  v_opt2_id uuid := '33333333-3333-4333-8333-333333333302';
  v_attempt1_id uuid := '44444444-4444-4444-8444-444444444401';
  v_attempt2_id uuid := '44444444-4444-4444-8444-444444444402';
  v_rem1_id uuid := '55555555-5555-4555-8555-555555555501';
  v_rem2_id uuid := '55555555-5555-4555-8555-555555555502';

  v_count integer;
  v_role public.user_role;
  v_active boolean;
  v_blocked boolean;
  v_new_unit_id uuid;
  v_priv_unit_id uuid;
  v_priv_act_id uuid;
  v_pub_unit_id uuid;
  v_pub_q_id uuid;
BEGIN
  -- =========================================================================
  -- 1. Metadata Audit: RLS enabled on ALL 29 public tables & no exposed SECURITY DEFINER
  -- =========================================================================
  SELECT count(*) INTO v_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r';

  IF v_count <> 29 THEN
    RAISE EXCEPTION 'Expected 29 tables in public schema, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relrowsecurity = false;

  IF v_count > 0 THEN
    RAISE EXCEPTION 'Found % public tables without RLS enabled', v_count;
  END IF;

  SELECT count(*) INTO v_count
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prosecdef = true;

  IF v_count > 0 THEN
    RAISE EXCEPTION 'Found % SECURITY DEFINER functions in exposed public schema', v_count;
  END IF;

  -- =========================================================================
  -- 2. Seed Verification (app_settings, heartbeat, 28 REG draft units, 34 prereqs, 112 QUIZ)
  -- =========================================================================
  SELECT count(*) INTO v_count FROM public.app_settings;
  IF v_count < 5 THEN
    RAISE EXCEPTION 'Expected >= 5 app_settings rows, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.heartbeat WHERE id = 1;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Expected heartbeat row id = 1, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.units
  WHERE track = 'REG' AND status = 'draft' AND is_public = true;
  IF v_count <> 28 THEN
    RAISE EXCEPTION 'Expected 28 REG draft units, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.unit_prerequisites;
  IF v_count <> 34 THEN
    RAISE EXCEPTION 'Expected 34 unit_prerequisites rows, found %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.activities WHERE kind = 'QUIZ';
  IF v_count <> 112 THEN
    RAISE EXCEPTION 'Expected 112 auto-created QUIZ activities (28 * 4), found %', v_count;
  END IF;

  -- =========================================================================
  -- 3. Auth User Trigger & Metadata Injection Protection
  -- =========================================================================
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  VALUES
    (v_pending_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pending1@test.local', 'hash', now(), '{}'::jsonb, '{"role":"superadmin","full_name":"Pending Satu"}'::jsonb, now(), now()),
    (v_student1_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student1@test.local', 'hash', now(), '{}'::jsonb, '{"role":"teacher","full_name":"Siswa Satu"}'::jsonb, now(), now()),
    (v_student2_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'student2@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Siswa Dua"}'::jsonb, now(), now()),
    (v_teacher1_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teacher1@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Guru Satu"}'::jsonb, now(), now()),
    (v_teacher2_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teacher2@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Guru Dua"}'::jsonb, now(), now()),
    (v_superadmin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'superadmin@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Super Admin"}'::jsonb, now(), now());

  -- Verify trigger ignored raw_user_meta_data.role and forced role = 'pending'
  SELECT p.role, p.is_active INTO v_role, v_active
  FROM public.profiles AS p
  WHERE p.id = v_pending_id;

  IF v_role <> 'pending' OR v_active <> true THEN
    RAISE EXCEPTION 'Trigger handle_new_user failed: role=%, active=%', v_role, v_active;
  END IF;

  -- Promote test fixtures using privileged role
  UPDATE public.profiles SET role = 'student' WHERE id IN (v_student1_id, v_student2_id);
  UPDATE public.profiles SET role = 'teacher' WHERE id IN (v_teacher1_id, v_teacher2_id);
  UPDATE public.profiles SET role = 'superadmin' WHERE id = v_superadmin_id;

  INSERT INTO public.teacher_settings (teacher_id, invite_code, invite_enabled, can_edit_content)
  VALUES
    (v_teacher1_id, 'GURU2345', true, true),
    (v_teacher2_id, 'GURU6789', true, false);

  INSERT INTO public.teacher_students (student_id, teacher_id, status)
  VALUES
    (v_student1_id, v_teacher1_id, 'active'),
    (v_student2_id, v_teacher2_id, 'active');

  -- Verify uq_teacher_students_active prevents two simultaneous active teachers
  v_blocked := false;
  BEGIN
    INSERT INTO public.teacher_students (student_id, teacher_id, status)
    VALUES (v_student1_id, v_teacher2_id, 'active');
  EXCEPTION WHEN unique_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'uq_teacher_students_active failed to block second active teacher';
  END IF;

  -- =========================================================================
  -- 4. Prepare Content & Learning Data Fixtures
  -- =========================================================================
  SELECT id INTO v_unit_x01_id FROM public.units WHERE code = 'X-01';
  SELECT id INTO v_unit_x02_id FROM public.units WHERE code = 'X-02';
  SELECT id INTO v_unit_x03_id FROM public.units WHERE code = 'X-03';

  -- X-01: published + public; X-02: published + non-public; X-03: draft + public
  UPDATE public.units SET status = 'published', is_public = true, published_at = now() WHERE id = v_unit_x01_id;
  UPDATE public.units SET status = 'published', is_public = false, published_at = now() WHERE id = v_unit_x02_id;

  SELECT id INTO v_act_x01_quiz_id
  FROM public.activities
  WHERE unit_id = v_unit_x01_id AND kind = 'QUIZ' AND level = 'FND';

  UPDATE public.activities SET status = 'published' WHERE id = v_act_x01_quiz_id;

  INSERT INTO public.activities (unit_id, subunit_code, kind, title, sort_order, status)
  VALUES
    (v_unit_x01_id, 'X-01.01', 'MAT', 'Konsep Eksponen', 1, 'published')
  RETURNING id INTO v_act_x01_mat_id;

  INSERT INTO public.activities (unit_id, subunit_code, kind, title, sort_order, status)
  VALUES
    (v_unit_x02_id, 'X-02.01', 'MAT', 'Konsep Logaritma', 1, 'published')
  RETURNING id INTO v_act_x02_mat_id;

  INSERT INTO public.activities (unit_id, subunit_code, kind, title, sort_order, status)
  VALUES
    (v_unit_x03_id, 'X-03.01', 'MAT', 'Pola Bilangan Draft', 1, 'draft')
  RETURNING id INTO v_act_x03_mat_id;

  INSERT INTO public.questions (id, unit_id, activity_id, level, type, stem_json, status, sort_order)
  VALUES (v_question1_id, v_unit_x01_id, v_act_x01_quiz_id, 'FND', 'mcq', '{"blocks":[{"type":"paragraph","text":"2^3 = ?"}]}'::jsonb, 'published', 1);

  INSERT INTO public.question_options (id, question_id, sort_order, content_json)
  VALUES
    (v_opt1_id, v_question1_id, 1, '{"text":"8"}'::jsonb),
    (v_opt2_id, v_question1_id, 2, '{"text":"6"}'::jsonb);

  INSERT INTO public.question_keys (question_id, correct_option_ids, explanation_json)
  VALUES (v_question1_id, ARRAY[v_opt1_id], '{"blocks":[{"type":"paragraph","text":"2*2*2=8"}]}'::jsonb);

  -- Progress, Attempts, Notes, Recommendations, Unlocks, XP, Study Days
  INSERT INTO public.activity_progress (student_id, activity_id)
  VALUES (v_student1_id, v_act_x01_mat_id), (v_student2_id, v_act_x01_mat_id);

  INSERT INTO public.attempts (id, student_id, activity_id, unit_id, level, status, score_points, max_points, score_pct)
  VALUES
    (v_attempt1_id, v_student1_id, v_act_x01_quiz_id, v_unit_x01_id, 'FND', 'finished', 1, 1, 100),
    (v_attempt2_id, v_student2_id, v_act_x01_quiz_id, v_unit_x01_id, 'FND', 'finished', 0, 1, 0);

  INSERT INTO public.attempt_questions (attempt_id, question_id, position, option_order)
  VALUES
    (v_attempt1_id, v_question1_id, 1, to_jsonb(ARRAY[v_opt1_id, v_opt2_id])),
    (v_attempt2_id, v_question1_id, 1, to_jsonb(ARRAY[v_opt2_id, v_opt1_id]));

  INSERT INTO public.attempt_answers (attempt_id, question_id, response, is_correct, points_awarded)
  VALUES
    (v_attempt1_id, v_question1_id, jsonb_build_object('selected', v_opt1_id), true, 1),
    (v_attempt2_id, v_question1_id, jsonb_build_object('selected', v_opt2_id), false, 0);

  INSERT INTO public.remediation_sessions (id, student_id, unit_id, status, question_items, total_questions, resolved_count)
  VALUES
    (v_rem1_id, v_student1_id, v_unit_x01_id, 'finished', jsonb_build_array(jsonb_build_object('question_id', v_question1_id, 'position', 1)), 1, 1),
    (v_rem2_id, v_student2_id, v_unit_x01_id, 'finished', jsonb_build_array(jsonb_build_object('question_id', v_question1_id, 'position', 1)), 1, 1);

  INSERT INTO public.remediation_answers (session_id, student_id, question_id, response, is_correct, points_awarded)
  VALUES
    (v_rem1_id, v_student1_id, v_question1_id, jsonb_build_object('selectedOptionId', v_opt1_id), true, 1),
    (v_rem2_id, v_student2_id, v_question1_id, jsonb_build_object('selectedOptionId', v_opt1_id), true, 1);

  INSERT INTO public.unit_level_progress (student_id, unit_id, level, best_score_pct, last_score_pct, attempts_count, status, achieved_at)
  VALUES
    (v_student1_id, v_unit_x01_id, 'FND', 100, 100, 1, 'achieved', now()),
    (v_student2_id, v_unit_x01_id, 'FND', 0, 0, 1, 'in_progress', null);

  INSERT INTO public.level_unlocks (student_id, unit_id, level, unlocked_by)
  VALUES (v_student1_id, v_unit_x01_id, 'APP', v_teacher1_id);

  INSERT INTO public.xp_events (student_id, kind, amount, ref_type, ref_id)
  VALUES
    (v_student1_id, 'material_completed', 5, 'activity', v_act_x01_mat_id::text),
    (v_student2_id, 'session_completed', 20, 'attempt', v_attempt2_id::text);

  -- Verify xp_events idempotency unique constraint
  v_blocked := false;
  BEGIN
    INSERT INTO public.xp_events (student_id, kind, amount, ref_type, ref_id)
    VALUES (v_student1_id, 'material_completed', 5, 'activity', v_act_x01_mat_id::text);
  EXCEPTION WHEN unique_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'uq_xp_events_idempotent failed to reject duplicate XP event';
  END IF;

  INSERT INTO public.study_days (student_id, day, activities_completed)
  VALUES
    (v_student1_id, date '2026-11-28', 2),
    (v_student2_id, date '2026-11-28', 1);

  INSERT INTO public.recommendations (student_id, teacher_id, unit_id, level, note)
  VALUES
    (v_student1_id, v_teacher1_id, v_unit_x01_id, 'APP', 'Lanjut Application'),
    (v_student2_id, v_teacher2_id, v_unit_x01_id, 'FND', 'Ulang Foundation');

  INSERT INTO public.teacher_notes (student_id, teacher_id, body)
  VALUES
    (v_student1_id, v_teacher1_id, 'Catatan privat guru 1'),
    (v_student2_id, v_teacher2_id, 'Catatan privat guru 2');

  INSERT INTO public.report_comments (student_id, teacher_id, period_start, period_end, body)
  VALUES (v_student1_id, v_teacher1_id, date '2026-11-01', date '2026-11-30', 'Bagus sekali');

  INSERT INTO public.report_exports (student_id, teacher_id, period_start, period_end)
  VALUES (v_student1_id, v_teacher1_id, date '2026-11-01', date '2026-11-30');

  INSERT INTO public.code_attempts (user_id, ip_hash, success)
  VALUES (v_pending_id, 'hash_abc', false);

  INSERT INTO public.audit_log (actor_id, action, entity, entity_id)
  VALUES (v_superadmin_id, 'seed_test', 'units', v_unit_x01_id::text);

  -- =========================================================================
  -- 5. RLS Tests — ANON
  -- =========================================================================
  SET LOCAL ROLE anon;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_count FROM public.units;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'anon must see only 1 published+public unit (X-01), saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.activities;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'anon must see only 2 published activities in X-01, saw %', v_count;
  END IF;

  -- Sensitive tables must reject anon
  FOREACH v_count IN ARRAY ARRAY[1] LOOP
    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.questions LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed questions'; END IF;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.question_options LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed question_options'; END IF;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.question_keys LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed question_keys'; END IF;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.profiles LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed profiles'; END IF;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.app_settings LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed app_settings'; END IF;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.remediation_sessions LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed remediation_sessions'; END IF;

    v_blocked := false;
    BEGIN
      PERFORM 1 FROM public.remediation_answers LIMIT 1;
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN RAISE EXCEPTION 'anon accessed remediation_answers'; END IF;
  END LOOP;

  -- =========================================================================
  -- 6. RLS Tests — PENDING USER
  -- =========================================================================
  RESET ROLE;
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_pending_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pending_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'pending user must see only own profile, saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.questions;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'pending user must see 0 questions, saw %', v_count;
  END IF;

  v_blocked := false;
  BEGIN
    UPDATE public.profiles SET role = 'student' WHERE id = v_pending_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'pending user managed to self-escalate role';
  END IF;

  -- =========================================================================
  -- 7. RLS Tests — STUDENT 1 vs STUDENT 2 & Anti-Escalation
  -- =========================================================================
  PERFORM set_config('request.jwt.claim.sub', v_student1_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student1_id::text, 'role', 'authenticated')::text, true);

  -- Own profile read & full_name update allowed
  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'student1 must see only 1 profile (own), saw %', v_count;
  END IF;

  UPDATE public.profiles SET full_name = 'Siswa Satu Updated' WHERE id = v_student1_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'student1 could not update own full_name';
  END IF;

  -- Cannot update student2 profile
  UPDATE public.profiles SET full_name = 'Hacked' WHERE id = v_student2_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'student1 updated student2 profile!';
  END IF;

  -- Anti-escalation: cannot modify role or is_active
  v_blocked := false;
  BEGIN
    UPDATE public.profiles SET role = 'superadmin' WHERE id = v_student1_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'student1 escalated role to superadmin!';
  END IF;

  v_blocked := false;
  BEGIN
    UPDATE public.profiles SET is_active = false WHERE id = v_student1_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'student1 modified is_active!';
  END IF;

  -- Zero direct access to questions, options, keys
  SELECT count(*) INTO v_count FROM public.questions;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read questions'; END IF;
  SELECT count(*) INTO v_count FROM public.question_options;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read question_options'; END IF;
  SELECT count(*) INTO v_count FROM public.question_keys;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read question_keys'; END IF;

  -- Sees published units (X-01 & X-02) but NOT draft X-03
  SELECT count(*) INTO v_count FROM public.units;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'student1 expected 2 published units, saw %', v_count;
  END IF;

  -- Sees only own progress/attempts/xp/study_days/recommendations/unlocks
  SELECT count(*) INTO v_count FROM public.attempts WHERE student_id = v_student2_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read student2 attempts'; END IF;
  SELECT count(*) INTO v_count FROM public.attempts WHERE student_id = v_student1_id;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 could not read own attempt'; END IF;
  SELECT count(*) INTO v_count FROM public.attempt_answers;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong attempt_answers count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.unit_level_progress;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong unit_level_progress count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.xp_events;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong xp_events count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.study_days;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong study_days count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.recommendations;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong recommendations count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.level_unlocks;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong level_unlocks count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_sessions;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong remediation_sessions count: %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_answers;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 saw wrong remediation_answers count: %', v_count; END IF;

  -- Cannot read private teacher/system tables
  SELECT count(*) INTO v_count FROM public.teacher_notes;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read teacher_notes'; END IF;
  SELECT count(*) INTO v_count FROM public.report_comments;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read report_comments'; END IF;
  SELECT count(*) INTO v_count FROM public.app_settings;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read app_settings'; END IF;
  SELECT count(*) INTO v_count FROM public.heartbeat;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student1 read heartbeat'; END IF;

  -- Cannot write to server-managed learning tables
  v_blocked := false;
  BEGIN
    INSERT INTO public.xp_events (student_id, kind, amount, ref_type, ref_id)
    VALUES (v_student1_id, 'session_completed', 999, 'hack', '1');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'student1 inserted xp_events directly'; END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.attempts (student_id, activity_id, unit_id, level, status)
    VALUES (v_student1_id, v_act_x01_quiz_id, v_unit_x01_id, 'FND', 'finished');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'student1 inserted attempts directly'; END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.remediation_sessions (student_id, unit_id, status)
    VALUES (v_student1_id, v_unit_x01_id, 'finished');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'student1 inserted remediation_sessions directly'; END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.remediation_answers (session_id, student_id, question_id, response, is_correct)
    VALUES (v_rem1_id, v_student1_id, v_question1_id, '{}'::jsonb, true);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'student1 inserted remediation_answers directly'; END IF;

  -- Switch to Student 2: verify isolation
  PERFORM set_config('request.jwt.claim.sub', v_student2_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student2_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.attempts WHERE student_id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student2 read student1 attempts'; END IF;
  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student2 read student1 profile'; END IF;

  -- =========================================================================
  -- 8. RLS Tests — TEACHER 1 (can_edit_content=true) vs TEACHER 2 (can_edit_content=false)
  -- =========================================================================
  PERFORM set_config('request.jwt.claim.sub', v_teacher1_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_teacher1_id::text, 'role', 'authenticated')::text, true);

  -- Teacher 1 sees own profile + active student1 (2 profiles), NOT student2 or teacher2
  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'teacher1 expected 2 profiles (self + student1), saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.attempts WHERE student_id = v_student2_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 read student2 attempts'; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_sessions WHERE student_id = v_student2_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 read student2 remediation_sessions'; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_answers WHERE student_id = v_student2_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 read student2 remediation_answers'; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_sessions WHERE student_id = v_student1_id;
  IF v_count <> 1 THEN RAISE EXCEPTION 'teacher1 could not read active student1 remediation_sessions'; END IF;

  SELECT count(*) INTO v_count FROM public.teacher_notes;
  IF v_count <> 1 THEN RAISE EXCEPTION 'teacher1 expected 1 own teacher_note, saw %', v_count; END IF;

  -- Teacher 1 cannot write teacher_notes or recommendations for student2
  v_blocked := false;
  BEGIN
    INSERT INTO public.teacher_notes (student_id, teacher_id, body)
    VALUES (v_student2_id, v_teacher1_id, 'Should fail');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'teacher1 wrote teacher_note for student2'; END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.recommendations (student_id, teacher_id, unit_id, level, note)
    VALUES (v_student2_id, v_teacher1_id, v_unit_x01_id, 'FND', 'Should fail');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'teacher1 wrote recommendation for student2'; END IF;

  -- Teacher 1 (can_edit_content=true) CAN read questions/keys & insert a draft unit (triggers 4 QUIZ rows)
  SELECT count(*) INTO v_count FROM public.question_keys;
  IF v_count <> 1 THEN RAISE EXCEPTION 'teacher1 (can_edit_content=true) could not read question_keys'; END IF;

  INSERT INTO public.units (code, grade, track, title, sort_order, status, created_by)
  VALUES ('TEST-01', 10, 'REG', 'Unit Uji Coba', 99, 'draft', v_teacher1_id)
  RETURNING id INTO v_new_unit_id;

  SELECT count(*) INTO v_count FROM public.activities WHERE unit_id = v_new_unit_id AND kind = 'QUIZ';
  IF v_count <> 4 THEN
    RAISE EXCEPTION 'Auto-QUIZ trigger did not create 4 quizzes for teacher1 new unit, created %', v_count;
  END IF;

  -- Teacher 1 cannot self-escalate to superadmin
  v_blocked := false;
  BEGIN
    UPDATE public.profiles SET role = 'superadmin' WHERE id = v_teacher1_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'teacher1 escalated role to superadmin'; END IF;

  -- Teacher 2 (can_edit_content=false): sees 28 public units (NOT teacher1 private TEST-01), CANNOT read keys or insert units
  PERFORM set_config('request.jwt.claim.sub', v_teacher2_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_teacher2_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.units;
  IF v_count <> 28 THEN
    RAISE EXCEPTION 'teacher2 expected 28 public units (excluding teacher1 private unit), saw %', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.question_keys;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'teacher2 (can_edit_content=false) read question_keys!';
  END IF;

  SELECT count(*) INTO v_count FROM public.teacher_notes WHERE teacher_id = v_teacher1_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'teacher2 read teacher1 private notes!';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.units (code, grade, track, title, sort_order, status, created_by)
    VALUES ('TEST-02', 10, 'REG', 'Unit Ditolak', 100, 'draft', v_teacher2_id);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'teacher2 (can_edit_content=false) inserted unit!';
  END IF;

  -- =========================================================================
  -- 8b. Fase 3 (MAN-05): Unit Visibility (Privat vs Publik) & Creator Isolation
  -- =========================================================================
  RESET ROLE;
  -- Beri teacher2 izin edit konten untuk menguji batas kepemilikan lintas guru
  UPDATE public.teacher_settings SET can_edit_content = true WHERE teacher_id = v_teacher2_id;

  -- Constraint check: unit 'private' tidak boleh memiliki is_public = true
  v_blocked := false;
  BEGIN
    INSERT INTO public.units (code, grade, track, title, sort_order, status, visibility, is_public, created_by)
    VALUES ('PRIV-BAD', 10, 'REG', 'Kontradiksi', 101, 'draft', 'private', true, v_teacher1_id);
  EXCEPTION WHEN check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'chk_units_private_not_public_catalog failed to block private + is_public=true';
  END IF;

  -- Buat unit Privat + Published milik teacher1 & unit Publik + Published milik teacher1
  INSERT INTO public.units (code, grade, track, title, sort_order, status, visibility, is_public, created_by, published_at)
  VALUES ('PRIV-T1', 10, 'REG', 'Bab Privat Guru 1', 102, 'published', 'private', false, v_teacher1_id, now())
  RETURNING id INTO v_priv_unit_id;

  INSERT INTO public.activities (unit_id, kind, title, sort_order, status, created_by)
  VALUES (v_priv_unit_id, 'MAT', 'Materi Privat Guru 1', 1, 'published', v_teacher1_id)
  RETURNING id INTO v_priv_act_id;

  INSERT INTO public.units (code, grade, track, title, sort_order, status, visibility, is_public, created_by, published_at)
  VALUES ('PUB-T1', 10, 'REG', 'Bab Publik Guru 1', 103, 'published', 'public', false, v_teacher1_id, now())
  RETURNING id INTO v_pub_unit_id;

  INSERT INTO public.questions (unit_id, activity_id, level, type, stem_json, status, sort_order, created_by)
  SELECT v_pub_unit_id, id, 'FND', 'mcq', '{"version":1,"blocks":[]}'::jsonb, 'published', 1, v_teacher1_id
  FROM public.activities
  WHERE unit_id = v_pub_unit_id AND kind = 'QUIZ' AND level = 'FND'
  LIMIT 1
  RETURNING id INTO v_pub_q_id;

  -- Anon hanya boleh melihat X-01 (published + public + is_public=true), BUKAN PRIV-T1 maupun PUB-T1 (is_public=false)
  SET LOCAL ROLE anon;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '', true);

  SELECT count(*) INTO v_count FROM public.units WHERE id IN (v_priv_unit_id, v_pub_unit_id);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'anon read non-catalog private/public unit!';
  END IF;

  -- Teacher2 (can_edit_content=true) TIDAK bisa SELECT unit Privat Guru 1, bisa SELECT unit Publik Guru 1, tapi DILARANG UPDATE/DELETE
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_teacher2_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_teacher2_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.units WHERE id = v_priv_unit_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher2 read teacher1 private unit!'; END IF;

  SELECT count(*) INTO v_count FROM public.activities WHERE id = v_priv_act_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher2 read teacher1 private activity!'; END IF;

  SELECT count(*) INTO v_count FROM public.units WHERE id = v_pub_unit_id;
  IF v_count <> 1 THEN RAISE EXCEPTION 'teacher2 could not read teacher1 public unit!'; END IF;

  UPDATE public.units SET title = 'Dibajak' WHERE id = v_pub_unit_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher2 updated teacher1 public unit!'; END IF;

  DELETE FROM public.units WHERE id = v_pub_unit_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher2 deleted teacher1 public unit!'; END IF;

  UPDATE public.questions SET status = 'draft' WHERE id = v_pub_q_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher2 updated teacher1 question!'; END IF;

  -- Student1 (aktif di Guru 1) BISA melihat unit Privat Guru 1 & unit Publik Guru 1
  PERFORM set_config('request.jwt.claim.sub', v_student1_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student1_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.units WHERE id = v_priv_unit_id;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student1 could not read own teacher private published unit!'; END IF;

  -- Student2 (aktif di Guru 2) TIDAK boleh melihat unit Privat Guru 1, tapi BISA melihat unit Publik Guru 1
  PERFORM set_config('request.jwt.claim.sub', v_student2_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student2_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.units WHERE id = v_priv_unit_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'student2 read teacher1 private unit!'; END IF;

  SELECT count(*) INTO v_count FROM public.units WHERE id = v_pub_unit_id;
  IF v_count <> 1 THEN RAISE EXCEPTION 'student2 could not read teacher1 public published unit!'; END IF;

  RESET ROLE;
  UPDATE public.teacher_settings SET can_edit_content = false WHERE teacher_id = v_teacher2_id;
  DELETE FROM public.units WHERE id IN (v_priv_unit_id, v_pub_unit_id);

  -- =========================================================================
  -- 9. Removed Student Isolation & Re-Join Lifecycle (FR-INV-4)
  -- =========================================================================
  RESET ROLE;
  UPDATE public.teacher_students
  SET status = 'removed', removed_at = now()
  WHERE student_id = v_student1_id AND teacher_id = v_teacher1_id AND status = 'active';

  -- Student1 can now join teacher2 while keeping historical removed row
  INSERT INTO public.teacher_students (student_id, teacher_id, status)
  VALUES (v_student1_id, v_teacher2_id, 'active');

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_teacher1_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_teacher1_id::text, 'role', 'authenticated')::text, true);

  -- Teacher1 still sees removed row in teacher_students (for screen G9)
  SELECT count(*) INTO v_count
  FROM public.teacher_students
  WHERE teacher_id = v_teacher1_id AND student_id = v_student1_id AND status = 'removed';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'teacher1 lost historical removed student row';
  END IF;

  -- Teacher1 no longer sees removed student1 profile, attempts, or private notes
  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 still sees removed student1 profile'; END IF;
  SELECT count(*) INTO v_count FROM public.attempts WHERE student_id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 still sees removed student1 attempts'; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_sessions WHERE student_id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 still sees removed student1 remediation_sessions'; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_answers WHERE student_id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 still sees removed student1 remediation_answers'; END IF;
  SELECT count(*) INTO v_count FROM public.teacher_notes WHERE student_id = v_student1_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'teacher1 still sees removed student1 notes'; END IF;

  -- =========================================================================
  -- 10. RLS Tests — SUPERADMIN (and teacher_notes privacy!)
  -- =========================================================================
  PERFORM set_config('request.jwt.claim.sub', v_superadmin_id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_superadmin_id::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 6 THEN RAISE EXCEPTION 'superadmin expected 6 profiles, saw %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.app_settings;
  IF v_count < 5 THEN RAISE EXCEPTION 'superadmin could not read app_settings'; END IF;
  SELECT count(*) INTO v_count FROM public.heartbeat;
  IF v_count <> 1 THEN RAISE EXCEPTION 'superadmin could not read heartbeat'; END IF;
  SELECT count(*) INTO v_count FROM public.question_keys;
  IF v_count <> 1 THEN RAISE EXCEPTION 'superadmin could not read question_keys'; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_sessions;
  IF v_count <> 2 THEN RAISE EXCEPTION 'superadmin expected 2 remediation_sessions, saw %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.remediation_answers;
  IF v_count <> 2 THEN RAISE EXCEPTION 'superadmin expected 2 remediation_answers, saw %', v_count; END IF;

  -- Superadmin must NOT see teacher_notes via RLS (teacher private notes)
  SELECT count(*) INTO v_count FROM public.teacher_notes;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'superadmin read teacher_notes via RLS!';
  END IF;

  -- =========================================================================
  -- 11. M7 Atomic Import RPC Isolation & Rollback Verification
  -- =========================================================================
  v_blocked := false;
  BEGIN
    PERFORM public.commit_content_import(
      v_superadmin_id,
      'text'::public.import_source,
      '{}'::jsonb
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'authenticated role executed commit_content_import directly!';
  END IF;

  SET LOCAL ROLE anon;
  v_blocked := false;
  BEGIN
    PERFORM public.commit_content_import(
      v_superadmin_id,
      'text'::public.import_source,
      '{}'::jsonb
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'anon role executed commit_content_import directly!';
  END IF;

  RESET ROLE;
  DECLARE
    v_import_res jsonb;
    v_before_units integer;
  BEGIN
    SELECT count(*) INTO v_before_units FROM public.units;

    -- Invalid payload in middle of transaction must roll back completely (no partial unit)
    v_blocked := false;
    BEGIN
      PERFORM public.commit_content_import(
        v_teacher1_id,
        'text'::public.import_source,
        jsonb_build_object(
          'units', jsonb_build_array(
            jsonb_build_object('code', 'IMP-FAIL-1', 'grade', 10, 'title', 'Gagal Parsial')
          ),
          'questions', jsonb_build_array(
            jsonb_build_object('unit_code', 'UNIT-TIDAK-ADA', 'level', 'FND', 'type', 'mcq', 'stem_json', '{}'::jsonb)
          )
        )
      );
    EXCEPTION WHEN OTHERS THEN
      v_blocked := true;
    END;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'commit_content_import accepted invalid missing unit question!';
    END IF;

    SELECT count(*) INTO v_count FROM public.units WHERE code = 'IMP-FAIL-1';
    IF v_count <> 0 THEN
      RAISE EXCEPTION 'commit_content_import left partial unit IMP-FAIL-1 after error!';
    END IF;

    -- Valid payload commits unit + activity + question + key + import_job + audit_log as draft
    v_import_res := public.commit_content_import(
      v_teacher1_id,
      'text'::public.import_source,
      jsonb_build_object(
        'units', jsonb_build_array(
          jsonb_build_object('code', 'IMP-OK-1', 'grade', 10, 'title', 'Unit Impor Uji')
        ),
        'activities', jsonb_build_array(
          jsonb_build_object(
            'unit_code', 'IMP-OK-1',
            'kind', 'MAT',
            'title', 'Materi Impor Uji',
            'content_json', jsonb_build_object('version', 1, 'blocks', '[]'::jsonb)
          )
        ),
        'questions', jsonb_build_array(
          jsonb_build_object(
            'unit_code', 'IMP-OK-1',
            'level', 'FND',
            'type', 'mcq',
            'stem_json', jsonb_build_object('version', 1, 'blocks', '[]'::jsonb),
            'tags', jsonb_build_array('uji-impor'),
            'options', jsonb_build_array(
              jsonb_build_object('content_json', jsonb_build_object('children', '[]'::jsonb), 'is_correct', true),
              jsonb_build_object('content_json', jsonb_build_object('children', '[]'::jsonb), 'is_correct', false)
            ),
            'explanation_json', jsonb_build_object('version', 1, 'blocks', '[]'::jsonb)
          )
        )
      )
    );

    IF (v_import_res ->> 'unitsCreated')::integer <> 1
      OR (v_import_res ->> 'activitiesCreated')::integer <> 1
      OR (v_import_res ->> 'questionsCreated')::integer <> 1 THEN
      RAISE EXCEPTION 'commit_content_import returned unexpected counts: %', v_import_res;
    END IF;

    SELECT count(*) INTO v_count
    FROM public.units
    WHERE code = 'IMP-OK-1' AND status = 'draft';
    IF v_count <> 1 THEN
      RAISE EXCEPTION 'Imported unit IMP-OK-1 missing or not draft';
    END IF;
  END;

  RESET ROLE;
  RAISE NOTICE '[OK] All M1-M7 schema, trigger, constraint, and RLS isolation assertions passed!';
END $$;

ROLLBACK;
