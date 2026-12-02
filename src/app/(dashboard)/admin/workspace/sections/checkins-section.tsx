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
import type { WorkspaceSettings } from "@/lib/types";
import { Toggle, SaveRow, useSettingsSave } from "../settings-shared";

type CheckInSchedule = {
  id: string;
  label?: string;
  house_ids?: string[];
  frequency?: "daily" | "weekly" | "biweekly" | "monthly";
  day_of_week?: number;
  day_of_month?: number;
  enabled?: boolean;
  last_sent_on?: string;
};

export function CheckInsSection({
  workspaceId,
  settings,
  houses = [],
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
  houses?: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-4">
      <MeetingRequirementCard workspaceId={workspaceId} settings={settings} />
      <SchedulesCard workspaceId={workspaceId} settings={settings} houses={houses} />
    </div>
  );
}

function MeetingRequirementCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [meetingRequirement, setMeetingRequirement] = useState<string>(() => {
    const raw = settings?.check_in_config as
      | { weekly_meeting_requirement?: unknown }
      | null
      | undefined;
    return typeof raw?.weekly_meeting_requirement === "number"
      ? String(raw.weekly_meeting_requirement)
      : "";
  });
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Meeting Requirement</CardTitle>
        <CardDescription>
          Printed in monthly check-in question 2 (&quot;Of your N mandatory
          meetings a week…&quot;). Leave blank for generic &quot;required weekly
          meetings&quot; phrasing.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <input
          id="meeting-requirement"
          type="number"
          min={1}
          max={100}
          value={meetingRequirement}
          onChange={(e) => setMeetingRequirement(e.target.value)}
          className="flex w-32 rounded-md border border-input bg-transparent px-3 py-2 text-sm"
          placeholder="e.g. 7"
        />
        <SaveRow
          pending={pending}
          message={message}
          onSave={() =>
            save({
              check_in_config: {
                weekly_meeting_requirement: meetingRequirement.trim()
                  ? Number(meetingRequirement)
                  : null,
              },
            })
          }
        />
      </CardContent>
    </Card>
  );
}

function SchedulesCard({
  workspaceId,
  settings,
  houses,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
  houses: { id: string; name: string }[];
}) {
  const [schedules, setSchedules] = useState<CheckInSchedule[]>(
    settings?.check_in_schedules ?? []
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Check-In Schedules</CardTitle>
        <CardDescription>
          Automatically send check-ins to houses on a cadence
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {schedules.map((sch, i) => (
          <div key={sch.id} className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <Input
                value={sch.label ?? ""}
                placeholder="Weekly check-in"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setSchedules((prev) =>
                    prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x))
                  )
                }
              />
              <select
                value={sch.frequency ?? "weekly"}
                onChange={(e) =>
                  setSchedules((prev) =>
                    prev.map((x, j) =>
                      j === i
                        ? {
                            ...x,
                            frequency: e.target.value as
                              | "daily"
                              | "weekly"
                              | "biweekly"
                              | "monthly",
                          }
                        : x
                    )
                  )
                }
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Every 2 weeks</option>
                <option value="monthly">Monthly</option>
              </select>
              {(sch.frequency === "weekly" || sch.frequency === "biweekly") && (
                <select
                  value={sch.day_of_week ?? 1}
                  onChange={(e) =>
                    setSchedules((prev) =>
                      prev.map((x, j) =>
                        j === i ? { ...x, day_of_week: Number(e.target.value) } : x
                      )
                    )
                  }
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                >
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, di) => (
                    <option key={di} value={di}>{d}</option>
                  ))}
                </select>
              )}
              {sch.frequency === "monthly" && (
                <select
                  value={sch.day_of_month ?? 1}
                  onChange={(e) =>
                    setSchedules((prev) =>
                      prev.map((x, j) =>
                        j === i ? { ...x, day_of_month: Number(e.target.value) } : x
                      )
                    )
                  }
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                >
                  {Array.from({ length: 28 }, (_, d) => (
                    <option key={d + 1} value={d + 1}>{`Day ${d + 1}`}</option>
                  ))}
                </select>
              )}
              <Toggle
                id={`sched-${sch.id}`}
                checked={sch.enabled !== false}
                onCheckedChange={(v) =>
                  setSchedules((prev) =>
                    prev.map((x, j) => (j === i ? { ...x, enabled: v } : x))
                  )
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSchedules((prev) => prev.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              {houses.map((h) => (
                <label key={h.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={(sch.house_ids ?? []).includes(h.id)}
                    onChange={(e) =>
                      setSchedules((prev) =>
                        prev.map((x, j) =>
                          j === i
                            ? {
                                ...x,
                                house_ids: e.target.checked
                                  ? [...(x.house_ids ?? []), h.id]
                                  : (x.house_ids ?? []).filter((id) => id !== h.id),
                              }
                            : x
                        )
                      )
                    }
                  />
                  {h.name}
                </label>
              ))}
            </div>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setSchedules((prev) => [
                ...prev,
                {
                  id: `sched-${Date.now()}`,
                  label: "",
                  house_ids: [],
                  frequency: "weekly",
                  day_of_week: 1,
                  enabled: true,
                },
              ])
            }
          >
            Add Schedule
          </Button>
        </div>
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ check_in_schedules: schedules })}
        />
      </CardContent>
    </Card>
  );
}
