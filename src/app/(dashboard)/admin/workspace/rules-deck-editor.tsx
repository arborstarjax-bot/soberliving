"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import type { RulesSlide } from "@/app/(rules)/rules/rules-content";

/**
 * Visual editor for the structured rules deck. Operators edit slides
 * as a list — title, intro note, and one rule per line — instead of
 * raw JSON. Slides serialize back to the RulesSlide JSON shape.
 *
 * Slides can carry advanced fields the visual editor doesn't expose
 * (`warning`, `bullets`, explicit item numbers, `titleColor`). Those
 * are preserved verbatim on save: we keep the original slide object
 * and merge only the fields the editor owns.
 */

export interface DeckSlideDraft {
  title: string;
  note: string;
  /** one rule per line */
  itemsText: string;
  /** original parsed slide, for preserving advanced fields */
  source: RulesSlide | null;
}

export function slidesToDrafts(slides: RulesSlide[]): DeckSlideDraft[] {
  return slides.map((s) => ({
    title: s.title ?? "",
    note: s.note ?? "",
    itemsText: (s.items ?? []).map((it) => it.text).join("\n"),
    source: s,
  }));
}

export function draftsToSlides(drafts: DeckSlideDraft[]): RulesSlide[] {
  return drafts
    .filter((d) => d.title.trim() || d.note.trim() || d.itemsText.trim())
    .map((d) => {
      const lines = d.itemsText
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const base: RulesSlide = { ...(d.source ?? { title: "" }) };
      base.title = d.title.trim();
      if (d.note.trim()) base.note = d.note.trim();
      else delete base.note;
      if (lines.length > 0) {
        // Preserve explicit numbering from the source when the line
        // count is unchanged; otherwise number sequentially.
        const sourceItems = d.source?.items ?? [];
        base.items = lines.map((text, i) => ({
          num:
            sourceItems.length === lines.length && sourceItems[i]?.num != null
              ? sourceItems[i].num
              : i + 1,
          text,
        }));
      } else {
        delete base.items;
      }
      return base;
    });
}

function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function RulesDeckEditor({
  initialSlides,
  onChange,
}: {
  initialSlides: RulesSlide[];
  onChange: (slides: RulesSlide[]) => void;
}) {
  const [drafts, setDrafts] = useState<DeckSlideDraft[]>(() =>
    slidesToDrafts(initialSlides)
  );

  function update(next: DeckSlideDraft[]) {
    setDrafts(next);
    onChange(draftsToSlides(next));
  }

  function patch(i: number, patch: Partial<DeckSlideDraft>) {
    update(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  }

  return (
    <div className="space-y-3">
      {drafts.map((d, i) => (
        <div key={i} className="space-y-2 rounded-md border p-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Slide {i + 1}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 w-9 lg:h-7 lg:w-7 p-0"
                disabled={i === 0}
                onClick={() => update(move(drafts, i, i - 1))}
                aria-label="Move slide up"
              >
                <ChevronUp className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 w-9 lg:h-7 lg:w-7 p-0"
                disabled={i === drafts.length - 1}
                onClick={() => update(move(drafts, i, i + 1))}
                aria-label="Move slide down"
              >
                <ChevronDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 w-9 lg:h-7 lg:w-7 p-0 text-destructive"
                onClick={() => update(drafts.filter((_, j) => j !== i))}
                aria-label="Delete slide"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <Input
            value={d.title}
            placeholder="Slide title (e.g. Zero Tolerance Rules)"
            onChange={(e) => patch(i, { title: e.target.value })}
          />
          <Input
            value={d.note}
            placeholder="Intro note (optional) — shown under the title"
            onChange={(e) => patch(i, { note: e.target.value })}
          />
          <textarea
            value={d.itemsText}
            rows={Math.min(8, Math.max(3, d.itemsText.split("\n").length + 1))}
            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            placeholder="Rules, one per line. Blank lines are ignored. <strong>HTML</strong> emphasis allowed. Use {house} where the workspace name should appear."
            onChange={(e) => patch(i, { itemsText: e.target.value })}
          />
          {(d.source?.warning || (d.source?.bullets?.length ?? 0) > 0) && (
            <p className="text-xs text-muted-foreground">
              This slide has advanced content (warnings or bullet blocks)
              that isn&apos;t shown here — it will be kept as-is when you
              save.
            </p>
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          update([...drafts, { title: "", note: "", itemsText: "", source: null }])
        }
      >
        <Plus className="mr-1 h-4 w-4" /> Add Slide
      </Button>
    </div>
  );
}
