"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { normalizeCommitmentTerms } from "@/lib/commitment-terms";
import type { RulesSlide } from "@/app/(rules)/rules/rules-content";
import type { WorkspaceSettings } from "@/lib/types";
import { ToggleRow, SaveRow, useSettingsSave } from "../settings-shared";
import { RulesDeckEditor } from "../rules-deck-editor";

type RulesMode = "default" | "sheet" | "deck";

export function RulesContractSection({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  return (
    <div className="space-y-4">
      <RulesCard workspaceId={workspaceId} settings={settings} />
      <CommitmentCard workspaceId={workspaceId} settings={settings} />
    </div>
  );
}

function RulesCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const initialMode: RulesMode = settings?.rules_slides
    ? "deck"
    : settings?.rules_text
      ? "sheet"
      : "default";
  const [mode, setMode] = useState<RulesMode>(initialMode);
  const [rulesText, setRulesText] = useState(settings?.rules_text ?? "");
  const [slides, setSlides] = useState<RulesSlide[]>(
    (settings?.rules_slides as RulesSlide[] | null) ?? []
  );
  const [requireRuleCheckoff, setRequireRuleCheckoff] = useState(
    settings?.require_rule_checkoff ?? false
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  function handleSave() {
    save({
      rules_text: mode === "sheet" ? rulesText || null : null,
      rules_slides: mode === "deck" ? slides : null,
      require_rule_checkoff: requireRuleCheckoff,
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>House Rules</CardTitle>
        <CardDescription>
          The rules residents read and acknowledge during onboarding
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label>How do you want to write your rules?</Label>
          <div className="flex flex-col gap-2 text-sm">
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name="rules-mode"
                className="mt-0.5"
                checked={mode === "default"}
                onChange={() => setMode("default")}
              />
              <span>
                <strong>Use the built-in generic rules</strong> — a
                program-neutral default deck covering common sober-living
                rules. Good starting point; you can switch to a custom deck
                later.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name="rules-mode"
                className="mt-0.5"
                checked={mode === "sheet"}
                onChange={() => setMode("sheet")}
              />
              <span>
                <strong>Simple rules sheet</strong> — one rule per line,
                shown as a single page.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="radio"
                name="rules-mode"
                className="mt-0.5"
                checked={mode === "deck"}
                onChange={() => setMode("deck")}
              />
              <span>
                <strong>Custom slide deck</strong> — organize rules into
                sections residents swipe through one at a time.
              </span>
            </label>
          </div>
        </div>

        {mode === "sheet" && (
          <div className="space-y-2">
            <Label htmlFor="rules-text">Rules sheet</Label>
            <textarea
              id="rules-text"
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              rows={7}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
              placeholder="Enter house rules, one per line…"
            />
          </div>
        )}

        {mode === "deck" && (
          <RulesDeckEditor initialSlides={slides} onChange={setSlides} />
        )}

        {mode === "default" && (
          <p className="rounded-md bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            Residents will see the built-in generic rules deck. Switching to
            a custom deck loads your current rules — or the generic ones as
            a starting point if none are set — so nothing is lost.
          </p>
        )}

        <div className="border-t pt-4">
          <ToggleRow
            id="require-rule-checkoff"
            label="Require rule checkoff"
            description="Resident must check off every rule before intake completes"
            checked={requireRuleCheckoff}
            onCheckedChange={setRequireRuleCheckoff}
          />
        </div>

        <SaveRow pending={pending} message={message} onSave={handleSave} />
      </CardContent>
    </Card>
  );
}

function CommitmentCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [directorName, setDirectorName] = useState(settings?.director_name ?? "");
  const [commitmentTerms, setCommitmentTerms] = useState(() =>
    normalizeCommitmentTerms(settings?.commitment_terms)
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Commitment Agreement</CardTitle>
        <CardDescription>
          The contract terms residents sign. Defaults are generic — edit to
          match your house contract.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="director-name">Executive Director name</Label>
          <p className="text-sm text-muted-foreground">
            Printed on the commitment agreement as the counter-signing
            &quot;Executive Director&quot;.
          </p>
          <input
            id="director-name"
            value={directorName}
            onChange={(e) => setDirectorName(e.target.value)}
            className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            placeholder="e.g. Jordan Smith"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="commitment-duration">
            Initial stay commitment (days)
          </Label>
          <input
            id="commitment-duration"
            type="number"
            min={1}
            max={5000}
            value={commitmentTerms.duration_days}
            onChange={(e) =>
              setCommitmentTerms((prev) => ({
                ...prev,
                duration_days: Number(e.target.value) || prev.duration_days,
              }))
            }
            className="flex w-32 rounded-md border border-input bg-transparent px-3 py-2 text-sm"
          />
        </div>

        {(
          [
            ["termination_notice", "Termination notice"],
            ["termination_timing", "Termination timing"],
            ["termination_cleaning", "Move-out cleaning"],
            ["early_move_out", "Early move-out clause"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={`commitment-${key}`}>{label}</Label>
            <textarea
              id={`commitment-${key}`}
              value={commitmentTerms[key]}
              onChange={(e) =>
                setCommitmentTerms((prev) => ({
                  ...prev,
                  [key]: e.target.value,
                }))
              }
              rows={2}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            />
          </div>
        ))}

        <SaveRow
          pending={pending}
          message={message}
          onSave={() =>
            save({
              director_name: directorName || null,
              commitment_terms: commitmentTerms,
            })
          }
        />
      </CardContent>
    </Card>
  );
}
