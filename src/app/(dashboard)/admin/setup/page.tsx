import { requireRole } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getWorkspace,
  getWorkspaceSettings,
  getWorkspacePaymentConfig,
} from "@/lib/workspace";
import { createAdminClient } from "@/lib/supabase/server";
import { SetupWizard } from "./setup-wizard";

export default async function SetupAssistantPage() {
  const user = await requireRole("admin");
  if (!user.workspace_id) redirect("/admin");

  const [workspace, settings, paymentConfig] = await Promise.all([
    getWorkspace(user.workspace_id),
    getWorkspaceSettings(user.workspace_id),
    getWorkspacePaymentConfig(user.workspace_id),
  ]);
  if (!workspace) redirect("/admin");

  const admin = createAdminClient();
  const { data: houses } = await admin
    .from("houses")
    .select("id, name")
    .eq("workspace_id", user.workspace_id)
    .eq("is_active", true)
    .order("name");

  return (
    <div className="py-4">
      <SetupWizard
        workspaceId={workspace.id}
        workspaceName={workspace.name}
        settings={settings}
        paymentConfig={paymentConfig}
        existingHouses={houses ?? []}
      />
    </div>
  );
}
