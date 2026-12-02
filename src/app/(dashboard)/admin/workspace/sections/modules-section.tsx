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
import { WORKSPACE_MODULES } from "@/lib/modules";
import type { WorkspaceSettings } from "@/lib/types";
import { Toggle, ToggleRow, SaveRow, useSettingsSave } from "../settings-shared";

const ALL_MODULES = WORKSPACE_MODULES.map((m) => m.slug);

export function ModulesSection({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  return (
    <div className="space-y-4">
      <FeaturesCard workspaceId={workspaceId} settings={settings} />
      <ModulesCard workspaceId={workspaceId} settings={settings} />
      <ResidentViewCard workspaceId={workspaceId} settings={settings} />
    </div>
  );
}

function FeaturesCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [enablePayments, setEnablePayments] = useState(settings?.enable_payments ?? true);
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Features</CardTitle>
        <CardDescription>
          Top-level capabilities for this workspace
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ToggleRow
          id="enable-payments"
          label="Enable Payments"
          description="When enabled, the Payments section is visible to staff and residents. When disabled, all payment-related features are hidden."
          checked={enablePayments}
          onCheckedChange={setEnablePayments}
        />
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ enable_payments: enablePayments })}
        />
      </CardContent>
    </Card>
  );
}

function ModulesCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [enabledModules, setEnabledModules] = useState<string[]>(
    settings?.enabled_modules ?? ALL_MODULES
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Modules</CardTitle>
        <CardDescription>
          Turn entire app sections on or off for this workspace
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {WORKSPACE_MODULES.map((mod) => (
          <div key={mod.slug} className="flex items-center justify-between gap-4">
            <Label htmlFor={`module-${mod.slug}`}>{mod.label}</Label>
            <Toggle
              id={`module-${mod.slug}`}
              checked={enabledModules.includes(mod.slug)}
              onCheckedChange={(v) =>
                setEnabledModules((prev) =>
                  v ? [...prev, mod.slug] : prev.filter((s) => s !== mod.slug)
                )
              }
            />
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Disabled modules disappear from the sidebar and their pages redirect
          to Home for everyone in this workspace.
        </p>
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ enabled_modules: enabledModules })}
        />
      </CardContent>
    </Card>
  );
}

function ResidentViewCard({
  workspaceId,
  settings,
}: {
  workspaceId: string;
  settings: WorkspaceSettings | null;
}) {
  const [residentModules, setResidentModules] = useState<string[]>(
    settings?.resident_modules ?? ALL_MODULES
  );
  const { pending, message, save } = useSettingsSave(workspaceId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resident View</CardTitle>
        <CardDescription>
          Which modules residents can see. Staff always see every enabled module.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {WORKSPACE_MODULES.map((m) => (
          <div key={m.slug} className="flex items-center justify-between">
            <Label htmlFor={`resident-module-${m.slug}`}>{m.label}</Label>
            <Toggle
              id={`resident-module-${m.slug}`}
              checked={residentModules.includes(m.slug)}
              onCheckedChange={(checked) =>
                setResidentModules((prev) =>
                  checked
                    ? [...new Set([...prev, m.slug])]
                    : prev.filter((x) => x !== m.slug)
                )
              }
            />
          </div>
        ))}
        <SaveRow
          pending={pending}
          message={message}
          onSave={() => save({ resident_modules: residentModules })}
        />
      </CardContent>
    </Card>
  );
}
