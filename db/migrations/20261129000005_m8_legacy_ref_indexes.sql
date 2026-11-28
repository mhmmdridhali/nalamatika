-- Milestone M8: Partial unique indexes on legacy_ref for idempotent legacy content migration
-- Authority: Spec.md (section 11.3 #7), PRD.md (section 7.2 & 15 M8)

CREATE UNIQUE INDEX IF NOT EXISTS uq_units_legacy_ref
  ON public.units (legacy_ref)
  WHERE legacy_ref IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_activities_legacy_ref
  ON public.activities (legacy_ref)
  WHERE legacy_ref IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_questions_legacy_ref
  ON public.questions (legacy_ref)
  WHERE legacy_ref IS NOT NULL;
