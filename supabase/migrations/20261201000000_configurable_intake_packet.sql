-- Configurable resident intake packet. Basic Info is always collected;
-- these jsonb maps control which optional data sections and standard
-- signature forms each workspace shows to new residents.
alter table public.workspace_settings
  add column if not exists intake_sections jsonb not null default '{"vehicle":true,"recovery_info":true,"employment":true,"emergency_contacts":true,"background_check":true}'::jsonb,
  add column if not exists intake_standard_forms jsonb not null default '{"house_rules":true,"good_neighbor":true,"confidentiality":true,"discharge":true,"release_of_information":true,"document_receipt":true}'::jsonb;
