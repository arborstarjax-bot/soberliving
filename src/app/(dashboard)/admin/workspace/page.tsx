import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  getWorkspace,
  getWorkspaceSettings,
  getWorkspacePaymentConfig,
  getWorkspaceMembers,
} from "@/lib/workspace";
import { createAdminClient } from "@/lib/supabase/server";
import { GeneralSection } from "./general-section";
import { PaymentConfigSection } from "./payment-config-section";
import { CurfewSection } from "./curfew-section";
import { MembersSection } from "./members-section";
import { BillingSection } from "./billing-section";
import { DeleteWorkspaceCard } from "./delete-workspace-card";
import { TimezoneCard } from "./timezone-card";
import { SettingsShell, type SettingsSectionDef } from "./settings-shell";
import { IntakeSection } from "./sections/intake-section";
import { RulesContractSection } from "./sections/rules-contract-section";
import { CheckInsSection } from "./sections/checkins-section";
import { OperationsSection } from "./sections/operations-section";
import { ModulesSection } from "./sections/modules-section";

export default async function WorkspaceSettingsPage() {
  const user = await requireRole("admin");

  if (!user.workspace_id) {
    redirect("/admin");
  }

  const [workspace, settings, paymentConfig, members, pendingMembers] =
    await Promise.all([
      getWorkspace(user.workspace_id),
      getWorkspaceSettings(user.workspace_id),
      getWorkspacePaymentConfig(user.workspace_id),
      getWorkspaceMembers(user.workspace_id, "active"),
      getWorkspaceMembers(user.workspace_id, "pending"),
    ]);

  if (!workspace) redirect("/admin");

  // Fetch houses for curfew config + check-in schedules
  const admin = createAdminClient();
  const { data: houses } = await admin
    .from("houses")
    .select("id, name")
    .eq("workspace_id", user.workspace_id)
    .eq("is_active", true)
    .order("name");

  const houseIds = (houses ?? []).map((h: { id: string }) => h.id);
  const { data: allCurfews } = houseIds.length > 0
    ? await admin
        .from("house_curfews")
        .select("*")
        .in("house_id", houseIds)
    : { data: [] };

  const paymentsEnabled = settings?.enable_payments !== false;

  const sections: SettingsSectionDef[] = [
    {
      id: "general",
      label: "General",
      group: "Workspace",
      content: (
        <div className="space-y-4">
          <GeneralSection workspace={workspace} />
          <TimezoneCard workspaceId={workspace.id} settings={settings} />
          <DeleteWorkspaceCard workspaceName={workspace.name} />
        </div>
      ),
    },
    {
      id: "members",
      label: "Members",
      group: "Workspace",
      content: (
        <MembersSection members={members} pendingMembers={pendingMembers} />
      ),
    },
    {
      id: "billing",
      label: "Billing",
      group: "Workspace",
      content: (
        <BillingSection
          billing={{
            subscription_tier:
              (workspace as { subscription_tier?: string | null })
                .subscription_tier ?? null,
            subscription_status:
              (workspace as { subscription_status?: string | null })
                .subscription_status ?? null,
            stripe_customer_id:
              (workspace as { stripe_customer_id?: string | null })
                .stripe_customer_id ?? null,
            stripe_subscription_id:
              (workspace as { stripe_subscription_id?: string | null })
                .stripe_subscription_id ?? null,
            trial_ends_at:
              (workspace as { trial_ends_at?: string | null })
                .trial_ends_at ?? null,
          }}
        />
      ),
    },
    {
      id: "modules",
      label: "Modules",
      group: "Features",
      content: <ModulesSection workspaceId={workspace.id} settings={settings} />,
    },
    ...(paymentsEnabled
      ? [
          {
            id: "payments",
            label: "Payments",
            group: "Features",
            content: (
              <PaymentConfigSection workspaceId={workspace.id} config={paymentConfig} />
            ),
          },
        ]
      : []),
    {
      id: "intake",
      label: "Intake",
      group: "Resident Onboarding",
      content: <IntakeSection workspaceId={workspace.id} settings={settings} />,
    },
    {
      id: "rules",
      label: "Rules & Agreement",
      group: "Resident Onboarding",
      content: (
        <RulesContractSection workspaceId={workspace.id} settings={settings} />
      ),
    },
    {
      id: "checkins",
      label: "Check-ins",
      group: "Resident Onboarding",
      content: (
        <CheckInsSection
          workspaceId={workspace.id}
          settings={settings}
          houses={houses ?? []}
        />
      ),
    },
    {
      id: "operations",
      label: "Automation",
      group: "House Operations",
      content: <OperationsSection workspaceId={workspace.id} settings={settings} />,
    },
    {
      id: "curfews",
      label: "Curfews",
      group: "House Operations",
      content: <CurfewSection houses={houses ?? []} curfews={allCurfews ?? []} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Workspace Settings</h1>
        <p className="text-muted-foreground">
          Manage your workspace configuration
        </p>
      </div>
      <Suspense>
        <SettingsShell sections={sections} defaultSection="general" />
      </Suspense>
    </div>
  );
}
