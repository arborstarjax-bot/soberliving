import { requireAuth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getWorkspaceSettings } from "@/lib/workspace";
import { QuickSignupForm } from "./quick-signup-form";
import { normalizeIntakeSections } from "@/lib/intake-config";

export default async function QuickSignupPage() {
  const user = await requireAuth();

  // If workspace requires full application, redirect to intake
  const wsSettings = user.workspace_id
    ? await getWorkspaceSettings(user.workspace_id)
    : null;
  if (wsSettings?.require_application) {
    redirect("/intake");
  }

  return (
    <QuickSignupForm sections={normalizeIntakeSections(wsSettings?.intake_sections)} />
  );
}
