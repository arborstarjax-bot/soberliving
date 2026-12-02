import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMMITMENT_TERMS,
  durationPhrase,
  normalizeCommitmentTerms,
  numberToWords,
} from "./commitment-terms";

describe("numberToWords", () => {
  it("renders legal-style hyphenated compounds", () => {
    expect(numberToWords(181)).toBe("one hundred-eighty-one");
    expect(numberToWords(180)).toBe("one hundred-eighty");
    expect(numberToWords(90)).toBe("ninety");
    expect(numberToWords(21)).toBe("twenty-one");
    expect(numberToWords(365)).toBe("three hundred-sixty-five");
  });
});

describe("durationPhrase", () => {
  it("matches the legacy contract phrasing for 181 days", () => {
    expect(durationPhrase(181)).toBe("one hundred-eighty-one (181)");
  });
});

describe("normalizeCommitmentTerms", () => {
  it("falls back to generic defaults for missing/invalid input", () => {
    expect(normalizeCommitmentTerms(null)).toEqual(DEFAULT_COMMITMENT_TERMS);
    expect(normalizeCommitmentTerms({ duration_days: "abc" }).duration_days).toBe(180);
    expect(normalizeCommitmentTerms({ duration_days: -5 }).duration_days).toBe(180);
  });

  it("keeps valid overrides", () => {
    const t = normalizeCommitmentTerms({
      duration_days: 90,
      early_move_out: "custom",
    });
    expect(t.duration_days).toBe(90);
    expect(t.early_move_out).toBe("custom");
    expect(t.termination_notice).toBe(DEFAULT_COMMITMENT_TERMS.termination_notice);
  });
});
