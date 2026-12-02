"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateWorkspaceSettings } from "./actions";

/**
 * Shared primitives for workspace-settings sections. Each section
 * component owns its own state and its own save lifecycle, so saving
 * one card never disables or disturbs another.
 */

export function Toggle({
  checked,
  onCheckedChange,
  id,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  id: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        checked ? "bg-primary" : "bg-muted-foreground/30"
      }`}
    >
      <span
        className={`pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export function ToggleRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-1">
        <label htmlFor={id} className="text-sm font-medium leading-none cursor-pointer">
          {label}
        </label>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      <Toggle id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

type SaveResult = { error?: string } | undefined;

/**
 * Per-section save lifecycle: independent pending state and save
 * message. `save` receives the field subset this section writes.
 */
export function useSettingsSave(workspaceId: string) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>("");

  function save(fields: Record<string, unknown>) {
    startTransition(async () => {
      const result = (await updateWorkspaceSettings(
        workspaceId,
        fields as Parameters<typeof updateWorkspaceSettings>[1]
      )) as SaveResult;
      if (result?.error) {
        setMessage(result.error);
      } else {
        setMessage("Saved");
        setTimeout(() => setMessage(""), 2000);
      }
    });
  }

  return { pending, message, save, setMessage };
}

export function SaveRow({
  pending,
  message,
  onSave,
  label = "Save Changes",
}: {
  pending: boolean;
  message: string;
  onSave: () => void;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-3 pt-2">
      <Button onClick={onSave} disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
      {message && (
        <p
          role="status"
          className={`text-sm ${message === "Saved" ? "text-green-600" : "text-destructive"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
