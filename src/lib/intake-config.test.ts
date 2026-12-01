import { describe, expect, it } from "vitest";
import {
  DEFAULT_INTAKE_SECTIONS,
  DEFAULT_INTAKE_STANDARD_FORMS,
  normalizeIntakeSections,
  normalizeIntakeStandardForms,
} from "./intake-config";

describe("intake config normalization", () => {
  it("defaults every optional section and standard form on", () => {
    expect(normalizeIntakeSections(null)).toEqual(DEFAULT_INTAKE_SECTIONS);
    expect(normalizeIntakeStandardForms(undefined)).toEqual(
      DEFAULT_INTAKE_STANDARD_FORMS
    );
  });

  it("preserves explicit false values while filling missing keys", () => {
    expect(
      normalizeIntakeSections({ vehicle: false, background_check: false })
    ).toEqual({
      ...DEFAULT_INTAKE_SECTIONS,
      vehicle: false,
      background_check: false,
    });
    expect(
      normalizeIntakeStandardForms({ house_rules: false, document_receipt: false })
    ).toEqual({
      ...DEFAULT_INTAKE_STANDARD_FORMS,
      house_rules: false,
      document_receipt: false,
    });
  });

  it("ignores malformed and unknown values", () => {
    expect(
      normalizeIntakeSections({ vehicle: "no", unknown: false })
    ).toEqual(DEFAULT_INTAKE_SECTIONS);
  });
});
