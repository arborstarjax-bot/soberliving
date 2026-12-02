import { requireAuth } from "@/lib/auth";
import { WorkspaceTimezoneSync } from "@/components/workspace-timezone-sync";
import { redirect } from "next/navigation";
import { hasPendingIntakeAcknowledgments } from "@/lib/intake-acknowledgments";

export default async function RulesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();

  // Any user who is a resident (regardless of admin/manager role) and
  // hasn't acknowledged rules yet. Non-residents skip straight to dashboard.
  if (!user.is_resident) {
    redirect("/dashboard");
  }

  if (!user.intake_completed) {
    redirect("/intake");
  }

  if (await hasPendingIntakeAcknowledgments(user.id, user.workspace_id)) {
    redirect("/checklist");
  }

  if (user.rules_acknowledged) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-dvh bg-background">
      <WorkspaceTimezoneSync workspaceId={user.workspace_id} />
      {children}
    </div>
  );
}
