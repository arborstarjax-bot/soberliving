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
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  INTAKE_SECTION_OPTIONS,
  INTAKE_STANDARD_FORM_OPTIONS,
  normalizeIntakeSections,
  normalizeIntakeStandardForms,
  type IntakeSectionId,
  type IntakeStandardFormId,
} from "@/lib/intake-config";
import type { WorkspaceSettings } from "@/lib/types";
import { Toggle, ToggleRow, SaveRow, useSettingsSave } from "../settings-shared";

export function IntakeSection({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  return (
    <div className="space-y-4">
      <RequirementsCard workspaceId={workspaceId} settings={settings} />
      <ApplicationContentCard workspaceId={workspaceId} settings={settings} />
      <ChecklistCard workspaceId={workspaceId} settings={settings} />
    </div>
  );
}

function RequirementsCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [requireApp, setRequireApp] = useState(settings?.require_application ?? true);
  const [requireCommitment, setRequireCommitment] = useState(settings?.require_commitment ?? true);
  const [intakeMode, setIntakeMode] = useState<"auto" | "requires_signoff">(
    settings?.intake_mode ?? "requires_signoff"
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Application Requirements</CardTitle>
        <CardDescription>
          What new residents must complete before using the app
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ToggleRow
          id="require-app"
          label="Require Application (Intake Packet)"
          description="When enabled, new residents must complete the full intake application. When disabled, only basic info is collected (name, phone, email, move-in date, plus any enabled recovery or emergency-contact fields)."
          checked={requireApp}
          onCheckedChange={setRequireApp}
        />
        <ToggleRow
          id="require-commitment"
          label="Require Commitment Agreement"
          description="When enabled, new residents must sign a commitment agreement before accessing the app. When disabled, residents can use the app immediately after completing onboarding."
          checked={requireCommitment}
          onCheckedChange={setRequireCommitment}
        />
        <div className="space-y-2 border-t pt-4">
          <Label>When someone joins via the invite link</Label>
          <div className="flex flex-col gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="intake-mode"
                checked={intakeMode === "auto"}
                onChange={() => setIntakeMode("auto")}
              />
              <span>
                <strong>Auto entry</strong> — they join the workspace
                immediately and can use the app right away.
              </span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="intake-mode"
                checked={intakeMode === "requires_signoff"}
                onChange={() => setIntakeMode("requires_signoff")}
              />
              <span>
                <strong>Require intake signoff</strong> — an admin must
                approve them before they get in.
              </span>
            </label>
          </div>
        </div>
        <SaveRow
          pending={pending}
          message={message}
          onSave={() =>
            save({
              require_application: requireApp,
              require_commitment: requireCommitment,
              intake_mode: intakeMode,
            })
          }
        />
      </CardContent>
    </Card>
  );
}

function ApplicationContentCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [intakeSections, setIntakeSections] = useState(() =>
    normalizeIntakeSections(settings?.intake_sections)
  );
  const [intakeStandardForms, setIntakeStandardForms] = useState(() =>
    normalizeIntakeStandardForms(settings?.intake_standard_forms)
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Application Content</CardTitle>
        <CardDescription>
          Choose what applicants see and sign. Basic Info is always required.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3 rounded-md border p-3">
          <Label>Application Sections</Label>
          <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 px-3 py-2">
            <div>
              <p className="text-sm font-medium">Basic Info</p>
              <p className="text-xs text-muted-foreground">
                Name, admission date, date of birth, gender, phone, email, and address
              </p>
            </div>
            <span className="text-xs font-medium text-muted-foreground">Required</span>
          </div>
          {INTAKE_SECTION_OPTIONS.map((section) => (
            <div key={section.id} className="flex items-center justify-between gap-4">
              <Label htmlFor={`intake-section-${section.id}`}>{section.label}</Label>
              <Toggle
                id={`intake-section-${section.id}`}
                checked={intakeSections[section.id]}
                onCheckedChange={(checked) =>
                  setIntakeSections((prev) => ({
                    ...prev,
                    [section.id as IntakeSectionId]: checked,
                  }))
                }
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-md border p-3">
          <div>
            <Label>Standard Signature Forms</Label>
            <p className="text-sm text-muted-foreground">
              Generic forms included in the application packet. Turn any off and
              upload workspace-specific forms in the document vault instead.
            </p>
          </div>
          {INTAKE_STANDARD_FORM_OPTIONS.map((form) => (
            <div key={form.id} className="flex items-center justify-between gap-4">
              <Label htmlFor={`intake-form-${form.id}`}>{form.label}</Label>
              <Toggle
                id={`intake-form-${form.id}`}
                checked={intakeStandardForms[form.id]}
                onCheckedChange={(checked) =>
                  setIntakeStandardForms((prev) => ({
                    ...prev,
                    [form.id as IntakeStandardFormId]: checked,
                  }))
                }
              />
            </div>
          ))}
        </div>

        <SaveRow
          pending={pending}
          message={message}
          onSave={() =>
            save({
              intake_sections: intakeSections,
              intake_standard_forms: intakeStandardForms,
            })
          }
        />
      </CardContent>
    </Card>
  );
}

function ChecklistCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [intakeSteps, setIntakeSteps] = useState<
    { id: string; label: string; required?: boolean }[]
  >(settings?.intake_steps ?? []);
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Intake Checklist</CardTitle>
        <CardDescription>
          Steps staff mark off during intake — e.g. paperwork signed, rent
          collected, house walk done
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {intakeSteps.map((step, i) => (
          <div key={step.id} className="flex items-center gap-2">
            <Input
              value={step.label}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setIntakeSteps((prev) =>
                  prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x))
                )
              }
            />
            <label className="flex items-center gap-1 text-xs whitespace-nowrap">
              <input
                type="checkbox"
                checked={!!step.required}
                onChange={(e) =>
                  setIntakeSteps((prev) =>
                    prev.map((x, j) =>
                      j === i ? { ...x, required: e.target.checked } : x
                    )
                  )
                }
              />
              Required
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIntakeSteps((prev) => prev.filter((_, j) => j !== i))}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setIntakeSteps((prev) => [
              ...prev,
              { id: `step-${Date.now()}`, label: "", required: false },
            ])
          }
        >
          Add Step
        </Button>
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ intake_steps: intakeSteps })}
        />
      </CardContent>
    </Card>
  );
}
