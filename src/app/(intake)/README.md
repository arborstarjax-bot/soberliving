# Intake

- `intake/` — multi-step wizard. Basic Info is mandatory; Vehicle, Recovery Info, Employment, Emergency Contacts, and Background Check render according to `workspace_settings.intake_sections`. Standard signature forms render according to `workspace_settings.intake_standard_forms`. Draft saves via `saveIntakeProgress`.
- `quick-signup/` — abbreviated intake for existing-tenant activations; recovery and emergency-contact fields follow the same section toggles.
- `checklist/` — resident-facing required acknowledgment checklist in `(onboarding)`; application completion alone does not bypass required vault-document signatures.
- Intake mode (`intake_mode` in workspace_settings): `auto_entry` vs `requires_signoff` → decides whether a completing resident activates immediately or queues on /intake-review.
- Required vault docs (`requires_intake_ack`) render as signable steps; `document_acknowledgments` records signature + timestamp.
