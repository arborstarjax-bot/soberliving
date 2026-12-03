import { describe, expect, it } from "vitest";
import {
  buildRulesSlides,
  normalizeRulesSlides,
  RULES_SLIDES,
} from "./rules-content";

describe("normalizeRulesSlides", () => {
  it("accepts a valid deck", () => {
    const deck = [
      {
        title: "My Rules",
        titleColor: "green",
        items: [{ num: 1, text: "Be good" }],
        bullets: ["a"],
        warning: "w",
        note: "n",
      },
    ];
    expect(normalizeRulesSlides(deck)).toEqual(deck);
  });

  it("returns null for non-arrays and empty input", () => {
    expect(normalizeRulesSlides(null)).toBeNull();
    expect(normalizeRulesSlides({})).toBeNull();
    expect(normalizeRulesSlides([])).toBeNull();
  });

  it("drops slides without a title and invalid item shapes", () => {
    const result = normalizeRulesSlides([
      { items: [{ text: "orphan" }] },
      { title: "Valid", items: [{ text: "ok" }, { nope: 1 }, "bad"] },
    ]);
    expect(result).toEqual([{ title: "Valid", items: [{ text: "ok" }] }]);
  });
});

describe("buildRulesSlides", () => {
  it("prefers structured workspace deck over rules_text and default", () => {
    const slides = buildRulesSlides(
      "Test House",
      "custom rule line",
      [{ title: "Deck Title", note: "note" }]
    );
    expect(slides).toHaveLength(1);
    expect(slides[0].title).toBe("Deck Title");
  });

  it("substitutes {house} and legacy JSL strings with the workspace name", () => {
    const slides = buildRulesSlides("Test House", null, [
      {
        title: "T",
        items: [
          { text: "Living at {house} is like JSL Sober Living Residences / JSL" },
        ],
      },
    ]);
    expect(slides[0].items?.[0].text).toBe(
      "Living at Test House is like Test House / Test House"
    );
  });

  it("escapes HTML in the workspace name during substitution", () => {
    const slides = buildRulesSlides('<script>"x"</script>', null, [
      { title: "T", note: "{house}" },
    ]);
    expect(slides[0].note).not.toContain("<script>");
  });

  it("falls back to rules_text when deck is invalid", () => {
    const slides = buildRulesSlides("H", "rule one\nrule two", [
      { nope: true },
    ]);
    expect(slides[0].title).toBe("House Rules");
    expect(slides[1].items?.[0].text).toBe("rule one");
  });

  it("falls back to the generic default and contains no operator branding", () => {
    const slides = buildRulesSlides("H", null);
    expect(slides.length).toBeGreaterThan(3);
    const allText = JSON.stringify(slides);
    expect(allText).not.toContain("JSL");
    expect(allText).not.toContain("Endless Summer");
    expect(allText).not.toContain("12-step");
  });

  it("generic default has no {house} tokens left after substitution", () => {
    const slides = buildRulesSlides("H", null);
    expect(JSON.stringify(slides)).not.toContain("{house}");
  });

  it("strips scripts and event handlers from operator-authored decks", () => {
    const slides = buildRulesSlides("H", null, [
      {
        title: "T",
        items: [
          {
            text: 'clean <strong>bold</strong> <script>alert(1)</script> <em onclick="x()">em</em> <img src=x onerror="y()">',
          },
        ],
      },
    ]);
    const text = slides[0].items?.[0].text ?? "";
    expect(text).toContain("<strong>bold</strong>");
    // tags carrying attributes are not restored — the attribute keeps
    // the escaped form from matching the bare allowlisted tag
    expect(text).not.toContain("<em ");
    expect(text).not.toContain("<script>");
    expect(text).not.toContain("</script>");
    expect(text).not.toContain("<img");
    // escaped remnants are inert text
    expect(text).toContain("&lt;script&gt;");
  });

  it("preserves br tags used by legacy warning text", () => {
    const slides = buildRulesSlides("H", null, [
      { title: "T", warning: "one<br/><br/>two" },
    ]);
    expect(slides[0].warning).toBe("one<br/><br/>two");
  });

  it("exposes a default deck free of operator-specific policy", () => {
    const raw = JSON.stringify(RULES_SLIDES);
    for (const banned of [
      "poppy",
      "sponsor",
      "30 days",
      "12-step",
      "Big Book",
    ]) {
      expect(raw).not.toContain(banned);
    }
  });
});
