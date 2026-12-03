import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getWorkspace, getWorkspaceSettings } from "@/lib/workspace";
import { IntakeFormWizard } from "./intake-form-wizard";
import {
  normalizeIntakeSections,
  normalizeIntakeStandardForms,
} from "@/lib/intake-config";

export default async function IntakePage() {
  const user = await requireAuth();

  if (user.intake_completed) {
    redirect("/dashboard");
  }

  const wsSettings = user.workspace_id
    ? await getWorkspaceSettings(user.workspace_id)
    : null;
  if (wsSettings && !wsSettings.require_application) {
    redirect("/quick-signup");
  }
  const intakeSections = normalizeIntakeSections(wsSettings?.intake_sections);
  const intakeStandardForms = normalizeIntakeStandardForms(
    wsSettings?.intake_standard_forms
  );

  // Resolve workspace name for the application form branding
  let facilityName = "Sober Living";
  if (user.workspace_id) {
    const ws = await getWorkspace(user.workspace_id);
    if (ws) facilityName = ws.name;
  }

  const adminClient = createAdminClient();
  const { data: draft } = await adminClient
    .from("intake_forms")
    .select("form_data, signatures")
    .eq("user_id", user.id)
    .eq("status", "draft")
    .single();

  return (
    <IntakeFormWizard
      userName={user.full_name}
      userEmail={user.email}
      facilityName={facilityName}
      intakeSections={intakeSections}
      intakeStandardForms={intakeStandardForms}
      initialData={draft?.form_data as Record<string, string> | null}
      initialSignatures={draft?.signatures as Record<string, string> | null}
    />
  );
}
