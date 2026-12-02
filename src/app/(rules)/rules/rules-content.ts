export interface RulesSlide {
  title: string;
  titleColor?: "green" | "blue" | "yellow";
  items?: { num?: number; text: string }[];
  bullets?: string[];
  warning?: string;
  note?: string;
}

/**
 * Generic, program-neutral default rules deck. Workspaces replace this
 * with their own content via `rules_slides` (structured JSON, seeded for
 * legacy workspaces) or `rules_text` (simple one-rule-per-line sheet).
 *
 * `{house}` in any string is replaced with the workspace name at render
 * time. Slide text is operator-authored HTML (rendered via
 * dangerouslySetInnerHTML) — `<strong>`/`<em>` are intentional.
 */
export const RULES_SLIDES: RulesSlide[] = [
  {
    title: "House Rules & Consequences",
    note: "{house} — Please read each section carefully. You will be asked to sign an acknowledgment at the end.",
  },
  {
    title: "Zero Tolerance Rules",
    items: [
      {
        num: 1,
        text: "<strong>Zero Tolerance</strong> for drug or alcohol use and/or possession. Violation may result in immediate discharge.",
      },
      {
        num: 2,
        text: "<strong>Zero Tolerance</strong> for stealing. Taking others' belongings or food without permission is considered stealing.",
      },
      {
        num: 3,
        text: "<strong>Zero Tolerance</strong> for destruction or vandalizing of {house} or other residents' property.",
      },
      {
        num: 4,
        text: "<strong>Zero Tolerance</strong> for sexually harassing or engaging in sexual behavior or language with any staff or resident.",
      },
      {
        num: 5,
        text: "<strong>Zero Tolerance</strong> for physical confrontation or altercation with any staff or resident. No physical or verbal threats. No weapons allowed on property or in residents' vehicles.",
      },
    ],
  },
  {
    title: "General Rules (1–5)",
    titleColor: "yellow",
    items: [
      {
        num: 1,
        text: "All medications must be taken as prescribed. Medications are not to be borrowed, lent, sold, or given away.",
      },
      {
        num: 2,
        text: "As a member of a recovering community, any resident who knows that another resident has violated the rules should report the behavior to staff.",
      },
      {
        num: 3,
        text: "Visitors must follow house policy and may be asked to leave at staff discretion.",
      },
      {
        num: 4,
        text: "Residents must attend recovery meetings as required by their program.",
      },
      {
        num: 5,
        text: "Residents must attend house meetings as scheduled by house staff.",
      },
    ],
  },
  {
    title: "General Rules (6–10)",
    titleColor: "yellow",
    items: [
      {
        num: 6,
        text: "Residents must be willing to submit to drug/alcohol screening at the request of staff. Refusal may be treated as a positive result.",
      },
      {
        num: 7,
        text: "Residents' rooms must be kept clean and beds made. Chores are to be completed as assigned. Curfew is enforced as posted by the house.",
      },
      {
        num: 8,
        text: "Residents must sleep at the house each night unless an overnight pass has been approved by staff.",
      },
      {
        num: 9,
        text: "Overnight guests are not permitted unless explicitly authorized by management.",
      },
      {
        num: 10,
        text: "Residents are responsible for the purchase of their own food and personal hygiene items unless otherwise provided by the house.",
      },
    ],
  },
  {
    title: "General Rules (11–15)",
    titleColor: "yellow",
    items: [
      {
        num: 11,
        text: "Residents with a vehicle must provide a copy of their insurance policy and driver's license as required by house policy.",
      },
      {
        num: 12,
        text: "Residents are not allowed to tamper with fire safety equipment, smoke alarms, exit signs, or any other safety features.",
      },
      {
        num: 13,
        text: "Furniture, beds, and appliances provided by {house} remain house property. Residents are financially liable for destruction or vandalism.",
      },
      {
        num: 14,
        text: "Residents must respect the privacy and anonymity of all residents. House business is confidential.",
      },
      {
        num: 15,
        text: "Residents are expected to keep good hygiene standards and wear appropriate clothing in common areas.",
      },
    ],
  },
  {
    title: "General Rules (16–18)",
    titleColor: "yellow",
    items: [
      {
        num: 16,
        text: "Bedrooms are the only areas approved for sleeping.",
      },
      {
        num: 17,
        text: "Room and property searches may be conducted by staff in accordance with house policy.",
      },
      {
        num: 18,
        text: "Residents are responsible for following local, state, and federal laws while being a resident.",
      },
    ],
  },
  {
    title: "Consequences",
    warning: "<strong>If residents fail to abide by these rules, {house} may revoke privileges</strong> and terminate their stay at the house as appropriate.<br/><br/><strong>Possible consequences include:</strong> early curfew, house restriction, revocation of overnight passes, extra chores, or discharge.<br/><br/>{house} reserves the right to make exceptions to these rules under specific circumstances.",
    note: "This is not a complete list of all possible rules and/or violations. As a resident, use your common sense when it comes to doing or not doing something that may affect yours and others' continued stay.",
  },
  {
    title: "What Residents Are Responsible For",
    titleColor: "blue",
    bullets: [
      "Staying sober and informing staff when they feel their sobriety is in danger",
      "Attending all scheduled meetings",
      "Paying rent on time",
      "Keeping the residence in a clean state",
      "Following all rules and adhering to curfew",
      "Acting as a good roommate and neighbor",
      "Informing staff of any negative situations around the property",
    ],
  },
  {
    title: "Final Notice",
    warning: "<strong>Relapse, physical violence or the threat of physical violence, or stealing may result in immediate discharge from the property.</strong><br/><br/><strong>This notification will serve as your only warning.</strong>",
    note: "On the next screen, please sign to acknowledge you have read and understood all house rules.",
  },
];

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Validates workspace-authored `rules_slides` JSON. Slides are
 * operator-authored HTML (same trust level as workspace settings input
 * generally), so this checks structure only — malformed slides are
 * dropped, and the result is null when nothing valid remains so callers
 * fall through to the next rules source.
 */
export function normalizeRulesSlides(input: unknown): RulesSlide[] | null {
  if (!Array.isArray(input)) return null;
  const slides: RulesSlide[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.title !== "string" || !r.title.trim()) continue;
    const slide: RulesSlide = { title: r.title };
    if (
      r.titleColor === "green" ||
      r.titleColor === "blue" ||
      r.titleColor === "yellow"
    ) {
      slide.titleColor = r.titleColor;
    }
    if (Array.isArray(r.items)) {
      const items = r.items
        .filter(
          (it): it is { num?: number; text: string } =>
            !!it &&
            typeof it === "object" &&
            typeof (it as Record<string, unknown>).text === "string"
        )
        .map((it) => ({
          ...(typeof it.num === "number" ? { num: it.num } : {}),
          text: it.text,
        }));
      if (items.length > 0) slide.items = items;
    }
    if (Array.isArray(r.bullets)) {
      const bullets = r.bullets.filter(
        (b): b is string => typeof b === "string"
      );
      if (bullets.length > 0) slide.bullets = bullets;
    }
    if (typeof r.warning === "string") slide.warning = r.warning;
    if (typeof r.note === "string") slide.note = r.note;
    slides.push(slide);
  }
  return slides.length > 0 ? slides : null;
}

/**
 * Slide text is rendered via dangerouslySetInnerHTML. Operator-authored
 * decks legitimately need inline formatting (the seeded legacy deck uses
 * <strong>, <em>, <br>), but a workspace admin must not be able to plant
 * scripts or event handlers in pages residents load. Sanitize by
 * escaping everything, then restoring exactly the allowlisted formatting
 * tags — attributes never survive, so no handlers or scripts can.
 */
function sanitizeSlideHtml(text: string): string {
  let out = escapeHtml(text);
  for (const tag of ["strong", "em", "br"]) {
    out = out
      .replaceAll(`&lt;${tag}&gt;`, `<${tag}>`)
      .replaceAll(`&lt;/${tag}&gt;`, `</${tag}>`)
      .replaceAll(`&lt;${tag}/&gt;`, `<${tag}/>`)
      .replaceAll(`&lt;${tag} /&gt;`, `<${tag} />`);
  }
  return out;
}

function substituteHouseName(text: string, safeName: string): string {
  return (
    text
      // Current token for generic/operator content.
      .replaceAll("{house}", safeName)
      // Legacy compatibility: workspaces seeded from the original
      // hardcoded deck still carry these strings in their stored JSON,
      // and historically rendered with the workspace name substituted.
      .replaceAll("JSL Sober Living Residences", safeName)
      .replaceAll("JSL", safeName)
  );
}

/**
 * Builds the rules deck for a workspace. Sources in priority order:
 *
 * 1. `rulesSlides` — structured JSON deck authored by the workspace
 *    (legacy workspaces were seeded with the deck that used to be
 *    hardcoded here).
 * 2. `rulesText` — simple custom rules sheet, one rule per line,
 *    chunked into plain slides.
 * 3. `RULES_SLIDES` — the generic program-neutral default.
 *
 * `{house}` tokens (and legacy seeded "JSL" strings) are replaced with
 * the workspace name. Dynamic strings (workspace name, custom rule
 * lines) are HTML-escaped — slide text is rendered via
 * dangerouslySetInnerHTML.
 */
export function buildRulesSlides(
  houseName: string,
  rulesText: string | null | undefined,
  rulesSlides?: unknown
): RulesSlide[] {
  const safeName = escapeHtml(houseName || "the house");
  const sub = (s: string) => substituteHouseName(s, safeName);
  const applySub = (deck: RulesSlide[]): RulesSlide[] =>
    deck.map((sl) => ({
      ...sl,
      title: sanitizeSlideHtml(sl.title),
      note: sl.note ? sub(sanitizeSlideHtml(sl.note)) : undefined,
      warning: sl.warning ? sub(sanitizeSlideHtml(sl.warning)) : undefined,
      items: sl.items?.map((it) => ({
        ...it,
        text: sub(sanitizeSlideHtml(it.text)),
      })),
      bullets: sl.bullets?.map((b) => sub(sanitizeSlideHtml(b))),
    }));

  const customSlides = normalizeRulesSlides(rulesSlides);
  if (customSlides) {
    return applySub(customSlides);
  }

  const text = rulesText?.trim();
  if (text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const slides: RulesSlide[] = [
      {
        title: "House Rules",
        note: `${safeName} — Please read each rule carefully. You will be asked to sign an acknowledgment at the end.`,
      },
    ];
    const CHUNK = 6;
    for (let i = 0; i < lines.length; i += CHUNK) {
      const part = lines.slice(i, i + CHUNK);
      slides.push({
        title:
          lines.length > CHUNK
            ? `House Rules (${i + 1}–${i + part.length})`
            : "House Rules",
        items: part.map((t, j) => ({ num: i + j + 1, text: escapeHtml(t) })),
      });
    }
    return slides;
  }

  return applySub(RULES_SLIDES);
}
