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
import { TIMEZONE_OPTIONS } from "@/lib/timezone";
import type { WorkspaceSettings } from "@/lib/types";
import { SaveRow, useSettingsSave } from "./settings-shared";

export function TimezoneCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [timezone, setTimezone] = useState(settings?.timezone ?? "America/New_York");
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Timezone</CardTitle>
        <CardDescription>
          Dates and times across the workspace (due dates, reminders,
          receipts). New houses inherit this; each house can override it on
          its own page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="workspace-timezone">Workspace timezone</Label>
          <select
            id="workspace-timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="h-9 w-full max-w-xs rounded-md border border-input bg-transparent px-2 text-sm"
          >
            {TIMEZONE_OPTIONS.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ timezone })}
        />
      </CardContent>
    </Card>
  );
}
