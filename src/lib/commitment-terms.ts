/**
 * Workspace-configurable commitment contract terms.
 *
 * The contract body rendered to residents was digitized from one
 * operator's paper agreement, with the commitment duration, termination
 * timing, and early move-out clauses hardcoded. Those variable terms now
 * come from `workspace_settings.commitment_terms` (jsonb); the defaults
 * below are generic. Legacy workspaces were seeded with the original
 * operator's exact text via migration so their contracts render
 * unchanged.
 */

export interface CommitmentTerms {
  /** Length of the initial stay commitment, in days. */
  duration_days: number;
  /** Termination-of-residency clause items. */
  termination_notice: string;
  termination_timing: string;
  termination_cleaning: string;
  /** Early move-out clause text. */
  early_move_out: string;
}

export const DEFAULT_COMMITMENT_TERMS: CommitmentTerms = {
  duration_days: 180,
  termination_notice:
    "A 30-day written notice is required prior to terminating services.",
  termination_timing:
    "Notice must be given at the beginning of a calendar month.",
  termination_cleaning:
    "Upon leaving, Resident's bedroom should be thoroughly cleaned.",
  early_move_out:
    "Leaving prior to the end of the commitment requires 48 hours' notice and no refunds will be issued.",
};

export function normalizeCommitmentTerms(input: unknown): CommitmentTerms {
  const src =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};
  const str = (v: unknown, fallback: string) =>
    typeof v === "string" && v.trim() ? v : fallback;
  return {
    duration_days:
      typeof src.duration_days === "number" &&
      Number.isFinite(src.duration_days) &&
      src.duration_days > 0 &&
      src.duration_days <= 5000
        ? Math.round(src.duration_days)
        : DEFAULT_COMMITMENT_TERMS.duration_days,
    termination_notice: str(
      src.termination_notice,
      DEFAULT_COMMITMENT_TERMS.termination_notice
    ),
    termination_timing: str(
      src.termination_timing,
      DEFAULT_COMMITMENT_TERMS.termination_timing
    ),
    termination_cleaning: str(
      src.termination_cleaning,
      DEFAULT_COMMITMENT_TERMS.termination_cleaning
    ),
    early_move_out: str(
      src.early_move_out,
      DEFAULT_COMMITMENT_TERMS.early_move_out
    ),
  };
}

const ONES = [
  "zero", "one", "two", "three", "four", "five", "six", "seven",
  "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen",
  "fifteen", "sixteen", "seventeen", "eighteen", "nineteen",
];
const TENS = [
  "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy",
  "eighty", "ninety",
];

/**
 * Legal-style number words with fully hyphenated compounds, matching
 * the paper contract's "one hundred-eighty-one" style. Supports
 * 1–9999, plenty for any stay commitment.
 */
export function numberToWords(n: number): string {
  if (n < 0 || n > 9999 || !Number.isInteger(n)) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) {
    const rem = n % 10;
    return rem === 0 ? TENS[Math.floor(n / 10)] : `${TENS[Math.floor(n / 10)]}-${ONES[rem]}`;
  }
  if (n < 1000) {
    const rem = n % 100;
    const head = `${ONES[Math.floor(n / 100)]} hundred`;
    return rem === 0 ? head : `${head}-${numberToWords(rem)}`;
  }
  const rem = n % 1000;
  const head = `${ONES[Math.floor(n / 1000)]} thousand`;
  return rem === 0 ? head : `${head}-${numberToWords(rem)}`;
}

/** "one hundred-eighty (180)" — the parenthesized legal duration phrase. */
export function durationPhrase(days: number): string {
  return `${numberToWords(days)} (${days})`;
}
