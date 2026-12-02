"use client";

import { useState, useEffect } from "react";
import { ScrollableTabs } from "@/components/ui/scrollable-tabs";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export interface SettingsSectionDef {
  id: string;
  label: string;
  group: string;
  content: React.ReactNode;
}

/**
 * Professional settings layout: grouped section navigation in a sticky
 * sidebar on desktop, a horizontally scrollable pill row on mobile.
 * The active section syncs to the `?section=` query param so settings
 * screens are deep-linkable.
 */
export function SettingsShell({
  sections,
  defaultSection,
}: {
  sections: SettingsSectionDef[];
  defaultSection: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const LEGACY_TAB_MAP: Record<string, string> = {
    onboarding: "intake",
    payments: "payments",
    curfews: "curfews",
    members: "members",
    billing: "billing",
    general: "general",
  };
  const legacy = searchParams.get("tab");
  const fromUrl =
    searchParams.get("section") ??
    (legacy ? (LEGACY_TAB_MAP[legacy] ?? null) : null);
  const valid = sections.some((s) => s.id === fromUrl);
  const [active, setActive] = useState(valid && fromUrl ? fromUrl : defaultSection);

  // Respond to back/forward navigation changing the query param.
  useEffect(() => {
    if (valid && fromUrl && fromUrl !== active) setActive(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromUrl]);

  function select(id: string) {
    setActive(id);
    const params = new URLSearchParams(searchParams.toString());
    params.set("section", id);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  const groups: { name: string; items: SettingsSectionDef[] }[] = [];
  for (const s of sections) {
    const g = groups.find((x) => x.name === s.group);
    if (g) g.items.push(s);
    else groups.push({ name: s.group, items: [s] });
  }

  const activeSection = sections.find((s) => s.id === active) ?? sections[0];

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
      {/* Mobile: horizontal pill row */}
      <ScrollableTabs className="flex gap-1 overflow-x-auto rounded-lg border border-border/50 bg-muted/30 p-1 lg:hidden">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => select(s.id)}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              s.id === active
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {s.label}
          </button>
        ))}
      </ScrollableTabs>

      {/* Desktop: grouped sidebar */}
      <nav className="hidden w-52 shrink-0 lg:block">
        <div className="sticky top-6 space-y-5">
          {groups.map((g) => (
            <div key={g.name}>
              <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {g.name}
              </p>
              <div className="space-y-0.5">
                {g.items.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => select(s.id)}
                    className={cn(
                      "block w-full rounded-md px-3 py-1.5 text-left text-sm transition-colors",
                      s.id === active
                        ? "bg-muted font-medium text-foreground"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </nav>

      <div className="min-w-0 flex-1">{activeSection?.content}</div>
    </div>
  );
}
