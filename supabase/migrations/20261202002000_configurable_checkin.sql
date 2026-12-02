-- Configurable check-in program parameters.
--
-- The monthly check-in question 2 read "Of your 7 mandatory meetings a
-- week" for every workspace — one operator's program requirement. The
-- weekly meeting requirement now lives in
-- workspace_settings.check_in_config; existing workspaces are seeded
-- with 7 so their check-ins read unchanged, new workspaces default to
-- generic "required weekly meetings" phrasing.

alter table public.workspace_settings
  add column if not exists check_in_config jsonb;

update public.workspace_settings
set check_in_config = '{"weekly_meeting_requirement": 7}'::jsonb
where check_in_config is null;
