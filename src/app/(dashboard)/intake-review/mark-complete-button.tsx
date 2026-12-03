"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useConfirmDialog } from "@/components/ui/confirm-dialog";
import { markIntakeComplete } from "./actions";

export function MarkCompleteButton({
  userId,
  userName,
}: {
  userId: string;
  userName: string;
}) {
  const [isPending, startTransition] = useTransition();
  const { confirm, confirmDialog } = useConfirmDialog();
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (
      !(await confirm({
        title: `Mark intake as complete for ${userName}?`,
        body: "This will skip the resident signature step.",
        confirmLabel: "Mark Complete",
      }))
    ) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await markIntakeComplete(userId);
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={handleClick}
        disabled={isPending}
        className="text-xs"
      >
        {isPending ? "Completing…" : "Mark Complete"}
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
      {confirmDialog}
    </>
  );
}
