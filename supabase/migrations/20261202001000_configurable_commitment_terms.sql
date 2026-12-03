-- Configurable commitment contract terms.
--
-- The resident commitment contract hardcoded one operator's terms:
-- a 181-day initial stay, termination notice tied to "the 6th month",
-- and an early move-out clause referencing the 6-month commitment.
-- These now live in workspace_settings.commitment_terms (jsonb) with
-- generic defaults in code. Existing workspaces are seeded with the
-- exact original text so already-signed-style contracts render
-- unchanged; new workspaces get the generic defaults.

alter table public.workspace_settings
  add column if not exists commitment_terms jsonb;

update public.workspace_settings
set commitment_terms = '{
  "duration_days": 181,
  "termination_notice": "A 30-day written notice is required prior to terminating services.",
  "termination_timing": "This must be done at the beginning of the 6th month or the beginning of any month after 6 month commitment is completed.",
  "termination_cleaning": "Upon leaving, Resident''s bedroom should be thoroughly cleaned.",
  "early_move_out": "Leaving prior to the end of the 6 month commitment require a 48 hours'' notice and no refunds will be issued."
}'::jsonb
where commitment_terms is null;
