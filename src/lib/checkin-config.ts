/**
 * Workspace-configurable monthly check-in parameters. The question text
 * rendered to residents (form + PDF) uses these; stored as jsonb so
 * future question configurability can grow here without new columns.
 */
export interface CheckInConfig {
  /** Required meetings per week, or null for generic phrasing. */
  weekly_meeting_requirement: number | null;
}

export const DEFAULT_CHECKIN_CONFIG: CheckInConfig = {
  weekly_meeting_requirement: null,
};

export function normalizeCheckInConfig(input: unknown): CheckInConfig {
  const src =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};
  const n = src.weekly_meeting_requirement;
  return {
    weekly_meeting_requirement:
      typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 100
        ? Math.round(n)
        : null,
  };
}

/** Question-2 phrasing shared by the form and the generated PDF. */
export function meetingRequirementQuestion(config: CheckInConfig): string {
  const n = config.weekly_meeting_requirement;
  return n
    ? `Of your ${n} mandatory meetings a week, are you making at least one of the following?`
    : "Of your required weekly meetings, are you making at least one of the following?";
}
