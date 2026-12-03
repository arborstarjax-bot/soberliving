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
import { REMINDER_TYPES } from "@/lib/reminders";
import type { WorkspaceSettings } from "@/lib/types";
import { Toggle, ToggleRow, SaveRow, useSettingsSave } from "../settings-shared";

export function OperationsSection({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  return (
    <div className="space-y-4">
      <AutomationCard workspaceId={workspaceId} settings={settings} />
      <PassesCard workspaceId={workspaceId} settings={settings} />
      <RemindersCard workspaceId={workspaceId} settings={settings} />
    </div>
  );
}

function AutomationCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [autoCycleChores, setAutoCycleChores] = useState(settings?.auto_cycle_chores ?? false);
  const [autoCycleFrequency, setAutoCycleFrequency] = useState(settings?.auto_cycle_frequency ?? "weekly");
  const [autoDemerit, setAutoDemerit] = useState(settings?.auto_demerit_missed_chores ?? false);
  const [autoDemeritMeetings, setAutoDemeritMeetings] = useState(settings?.auto_demerit_missed_meetings ?? false);
  const [autoDemeritCurfew, setAutoDemeritCurfew] = useState(settings?.auto_demerit_missed_curfew ?? false);
  const [requireChorePhoto, setRequireChorePhoto] = useState(settings?.require_chore_photo ?? false);
  const [requireMeetingPhoto, setRequireMeetingPhoto] = useState(settings?.require_meeting_photo ?? false);
  const { pending, message, save } = useSettingsSave(workspaceId);

  function handleSave() {
    const fields: Record<string, unknown> = {
      auto_cycle_chores: autoCycleChores,
      auto_demerit_missed_chores: autoDemerit,
      auto_demerit_missed_meetings: autoDemeritMeetings,
      auto_demerit_missed_curfew: autoDemeritCurfew,
      require_chore_photo: requireChorePhoto,
      require_meeting_photo: requireMeetingPhoto,
    };
    // Only write the frequency column when auto-cycle is on — older
    // databases may not have the column yet, and it is unused otherwise.
    if (autoCycleChores) fields.auto_cycle_frequency = autoCycleFrequency;
    save(fields);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chores &amp; Meetings</CardTitle>
        <CardDescription>
          Automation and photo requirements for this workspace
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ToggleRow
          id="auto-cycle"
          label="Auto-Cycle Chores"
          description="When enabled, a new chore rotation starts automatically when the current cycle ends — chores are re-dealt fairly across all active residents. When disabled, staff start each rotation manually."
          checked={autoCycleChores}
          onCheckedChange={setAutoCycleChores}
        />
        {autoCycleChores && (
          <div className="flex items-center justify-between gap-4 pl-1">
            <div className="space-y-1">
              <Label htmlFor="auto-cycle-frequency">Auto-Cycle Frequency</Label>
              <p className="text-sm text-muted-foreground">
                How often a new rotation starts — each auto-created cycle lasts
                this long (monthly = every 4 weeks).
              </p>
            </div>
            <select
              id="auto-cycle-frequency"
              value={autoCycleFrequency}
              onChange={(e) =>
                setAutoCycleFrequency(
                  e.target.value as "daily" | "weekly" | "biweekly" | "monthly"
                )
              }
              className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Every 2 weeks</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        )}
        <ToggleRow
          id="auto-demerit"
          label="Auto-Demerit on Missed Chore"
          description="When enabled, a chore not marked completed by the next day gets a 1-point demerit automatically. When disabled, missed chores are flagged for staff to review by hand."
          checked={autoDemerit}
          onCheckedChange={setAutoDemerit}
        />
        <ToggleRow
          id="auto-demerit-meetings"
          label="Auto-Demerit on Missed Meeting"
          description="Issue a 1-point demerit at week's end when a resident logged no meeting that week."
          checked={autoDemeritMeetings}
          onCheckedChange={setAutoDemeritMeetings}
        />
        <ToggleRow
          id="auto-demerit-curfew"
          label="Auto-Demerit on Missed Curfew"
          description="Issue a 1-point demerit when a resident is still signed out past curfew."
          checked={autoDemeritCurfew}
          onCheckedChange={setAutoDemeritCurfew}
        />
        <ToggleRow
          id="require-chore-photo"
          label="Require Photo for Chores"
          description="When enabled, residents must upload a photo to sign off a chore. When disabled, photos are optional unless set per resident."
          checked={requireChorePhoto}
          onCheckedChange={setRequireChorePhoto}
        />
        <ToggleRow
          id="require-meeting-photo"
          label="Require Photo for Meetings"
          description="When enabled, residents must upload a photo (e.g. of a signed slip) when logging a meeting signoff."
          checked={requireMeetingPhoto}
          onCheckedChange={setRequireMeetingPhoto}
        />
        <SaveRow pending={pending} message={message} onSave={handleSave} />
      </CardContent>
    </Card>
  );
}

function PassesCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [passApprover, setPassApprover] = useState<"manager" | "admin" | "both">(
    settings?.pass_approver ?? "both"
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Passes</CardTitle>
        <CardDescription>
          Who gives the final approval on an overnight pass
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          {(
            [
              {
                value: "both",
                label: "House Manager, then Admin",
                desc: "A house manager approves first, then an admin gives the final approval.",
              },
              {
                value: "manager",
                label: "House Manager only",
                desc: "The house manager's approval is final — no admin step.",
              },
              {
                value: "admin",
                label: "Admin only",
                desc: "Passes skip the house manager and go straight to an admin.",
              },
            ] as const
          ).map((opt) => (
            <label
              key={opt.value}
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 transition ${
                passApprover === opt.value
                  ? "border-primary bg-primary/5"
                  : "border-border"
              }`}
            >
              <input
                type="radio"
                name="pass-approver"
                value={opt.value}
                checked={passApprover === opt.value}
                onChange={() => setPassApprover(opt.value)}
                className="mt-0.5"
              />
              <span>
                <span className="block text-sm font-medium">{opt.label}</span>
                <span className="block text-sm text-muted-foreground">{opt.desc}</span>
              </span>
            </label>
          ))}
          <p className="text-xs text-muted-foreground">
            The covering resident always approves first — this controls who
            reviews the pass after them.
          </p>
        </div>
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ pass_approver: passApprover })}
        />
      </CardContent>
    </Card>
  );
}

function RemindersCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [reminders, setReminders] = useState<
    Record<string, { enabled: boolean; timing: "day_of" | "day_before" }>
  >(() => {
    const out: Record<string, { enabled: boolean; timing: "day_of" | "day_before" }> = {};
    for (const t of REMINDER_TYPES) {
      const saved = settings?.reminder_settings?.[t.slug];
      out[t.slug] = {
        enabled: saved?.enabled !== false,
        timing: saved?.timing === "day_before" ? "day_before" : "day_of",
      };
    }
    return out;
  });
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reminders</CardTitle>
        <CardDescription>
          Which automated reminders residents receive, and when
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {REMINDER_TYPES.map((t) => {
          const r = reminders[t.slug];
          return (
            <div key={t.slug} className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <Label htmlFor={`reminder-${t.slug}`}>{t.label}</Label>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name={`timing-${t.slug}`}
                      checked={r.timing === "day_of"}
                      onChange={() =>
                        setReminders((prev) => ({
                          ...prev,
                          [t.slug]: { ...prev[t.slug], timing: "day_of" },
                        }))
                      }
                    />
                    Day of
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name={`timing-${t.slug}`}
                      checked={r.timing === "day_before"}
                      onChange={() =>
                        setReminders((prev) => ({
                          ...prev,
                          [t.slug]: { ...prev[t.slug], timing: "day_before" },
                        }))
                      }
                    />
                    Day before
                  </label>
                </div>
              </div>
              <Toggle
                id={`reminder-${t.slug}`}
                checked={r.enabled}
                onCheckedChange={(v) =>
                  setReminders((prev) => ({
                    ...prev,
                    [t.slug]: { ...prev[t.slug], enabled: v },
                  }))
                }
              />
            </div>
          );
        })}
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ reminder_settings: reminders })}
        />
      </CardContent>
    </Card>
  );
}
