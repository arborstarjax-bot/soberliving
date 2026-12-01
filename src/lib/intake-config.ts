export const INTAKE_SECTION_OPTIONS = [
  { id: "vehicle", label: "Vehicle" },
  { id: "recovery_info", label: "Recovery Info" },
  { id: "employment", label: "Employment" },
  { id: "emergency_contacts", label: "Emergency Contacts" },
  { id: "background_check", label: "Background Check" },
] as const;

export type IntakeSectionId = (typeof INTAKE_SECTION_OPTIONS)[number]["id"];
export type IntakeSectionsConfig = Record<IntakeSectionId, boolean>;

export const INTAKE_STANDARD_FORM_OPTIONS = [
  { id: "house_rules", label: "House Rules & Expectations" },
  { id: "good_neighbor", label: "Good Neighbor Policy" },
  { id: "confidentiality", label: "Confidentiality Policy" },
  { id: "discharge", label: "Discharge Policy" },
  { id: "release_of_information", label: "Release of Information" },
  { id: "document_receipt", label: "Document Receipt Acknowledgment" },
] as const;

export type IntakeStandardFormId =
  (typeof INTAKE_STANDARD_FORM_OPTIONS)[number]["id"];
export type IntakeStandardFormsConfig = Record<IntakeStandardFormId, boolean>;

export const DEFAULT_INTAKE_SECTIONS: IntakeSectionsConfig = {
  vehicle: true,
  recovery_info: true,
  employment: true,
  emergency_contacts: true,
  background_check: true,
};

export const DEFAULT_INTAKE_STANDARD_FORMS: IntakeStandardFormsConfig = {
  house_rules: true,
  good_neighbor: true,
  confidentiality: true,
  discharge: true,
  release_of_information: true,
  document_receipt: true,
};

function normalizeToggleMap<T extends string>(
  value: unknown,
  defaults: Record<T, boolean>
): Record<T, boolean> {
  const input =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const out = { ...defaults };
  for (const key of Object.keys(defaults) as T[]) {
    if (typeof input[key] === "boolean") out[key] = input[key];
  }
  return out;
}

export function normalizeIntakeSections(value: unknown): IntakeSectionsConfig {
  return normalizeToggleMap(value, DEFAULT_INTAKE_SECTIONS);
}

export function normalizeIntakeStandardForms(
  value: unknown
): IntakeStandardFormsConfig {
  return normalizeToggleMap(value, DEFAULT_INTAKE_STANDARD_FORMS);
}
