import { requireAuth } from "@/lib/auth";
import { WorkspaceTimezoneSync } from "@/components/workspace-timezone-sync";

export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  return (
    <div className="min-h-screen bg-background">
      <WorkspaceTimezoneSync workspaceId={user.workspace_id} />
      <div className="container mx-auto max-w-3xl p-4 lg:p-8">
        {children}
      </div>
    </div>
  );
}
