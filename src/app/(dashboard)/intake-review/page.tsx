import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MarkCompleteButton } from "./mark-complete-button";
import { IntakeChecklistPanel } from "./intake-checklist-panel";
import { ReopenButton } from "./reopen-button";
import { ApplicationReview } from "./application-review";
import { EditPendingCommitmentDialog } from "./edit-pending-commitment-dialog";
import { ResendCommitmentButton } from "./resend-commitment-button";
import { formatDateOnly, getHouseToday } from "@/lib/timezone";
import { getWorkspace, getWorkspaceSettings, getWorkspacePaymentConfig } from "@/lib/workspace";
import {
  normalizeIntakeSections,
  normalizeIntakeStandardForms,
} from "@/lib/intake-config";
import { getUserWorkspaceTimezone } from "@/lib/workspace";

type Tab = "pending" | "approved" | "denied";

const TABS: { value: Tab; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "denied", label: "Denied" },
];

function buildTabHref(tab: Tab): string {
  // Intake Review tabs don't share URL params with anything else yet
  // (no pagination, no search). Keeping the href shape simple here so
  // adding pagination later is just a matter of preserving ?page=.
  return `/intake-review?tab=${tab}`;
}

export default async function IntakeReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  // Intake review is admin-only. Managers handle operational intake
  // (in-person logistics, move-in day) but don't perform approve/deny
  // or housing assignment on the platform.
  const currentUser = await requireRole("admin");
  const isAdmin = currentUser.role === "admin";
  const adminClient = createAdminClient();

  const params = await searchParams;
  const tab: Tab =
    params.tab === "approved" || params.tab === "denied"
      ? params.tab
      : "pending";

  // Fetch every user who submitted intake (across all three buckets) in
  // one query, plus their commitment state and intake form payload.
  // Partitioning happens in memory rather than three separate queries
  // because we want a consistent snapshot and the dataset is bounded
  // (one row per prospective resident).
  // Intake applicants have no house yet, so scope by workspace_id so
  // one workspace's admin never reviews another workspace's applicants.
  let intakeUsersQuery = adminClient
    .from("users")
    .select(
      "id, full_name, email, phone, intake_completed, commitment_signed, is_resident, is_active, account_status, denial_reason, denied_at, created_at"
    )
    .eq("intake_completed", true)
    .order("created_at", { ascending: false });
  if (currentUser.workspace_id) {
    intakeUsersQuery = intakeUsersQuery.eq(
      "workspace_id",
      currentUser.workspace_id
    );
  }
  // Houses used for the housing-assignment dropdown must also be
  // workspace-scoped.
  let housesQuery = adminClient
    .from("houses")
    .select("id, name, address")
    .eq("is_active", true)
    .order("name");
  if (currentUser.workspace_id) {
    housesQuery = housesQuery.eq("workspace_id", currentUser.workspace_id);
  }
  // Discharged residents stay out of the queue entirely: their
  // users row keeps intake_completed/is_active, but discharge is
  // meant to end their review cycle. A user is only excluded when
  // every resident record they have is discharged — reinstated
  // residents get an 'active' record back, even when an older
  // discharged record still exists. residents has no workspace_id,
  // so the tenant scope is applied client-side via house_id below.
  // Fire the independent fetches first; residentsQuery depends on
  // the applicant ids, so it joins the batch once they resolve.
  const intakeUsersPromise = intakeUsersQuery;
  const commitmentsPromise = adminClient
    .from("house_commitments")
    .select(
      "user_id, status, commitment_start_date, house_id, payment_frequency, rent_amount, admin_fee, commitment_term, notes, parent_commitment_id"
    )
    // Only live commitments count as "already approved" — a
    // discharged/reinstated resident keeps their old cancelled row
    // for history but must re-enter the pending queue.
    .in("status", [
      "active",
      "pending_staff_signature",
      "pending_resident_signature",
    ]);
  const housesPromise = housesQuery;

  const { data: intakeUsersRaw } = await intakeUsersPromise;

  // Scoped to the applicants themselves — bounded by the queue size,
  // never truncated by the PostgREST row cap.
  const applicantIds = (intakeUsersRaw ?? []).map((u) => u.id);
  const residentsQuery = adminClient
    .from("residents")
    .select("user_id, house_id, status")
    .in("user_id", applicantIds.length ? applicantIds : ["00000000-0000-0000-0000-000000000000"]);

  const [{ data: commitmentsRaw }, { data: housesRaw }, { data: dischargedRaw }] =
    await Promise.all([commitmentsPromise, housesPromise, residentsQuery]);

  // Fetch workspace settings to determine if commitment is required
  const wsSettings = currentUser.workspace_id
    ? await getWorkspaceSettings(currentUser.workspace_id)
    : null;
  const paymentConfig = currentUser.workspace_id
    ? await getWorkspacePaymentConfig(currentUser.workspace_id)
    : null;
  const requireCommitment = wsSettings?.require_commitment !== false;
  const ws = currentUser.workspace_id
    ? await getWorkspace(currentUser.workspace_id)
    : null;
  const facilityName = ws?.name ?? "Sober Living";
  const intakeSections = normalizeIntakeSections(wsSettings?.intake_sections);
  const intakeStandardForms = normalizeIntakeStandardForms(
    wsSettings?.intake_standard_forms
  );

  const intakeUsers = intakeUsersRaw ?? [];
  const commitments = commitmentsRaw ?? [];
  const houses = housesRaw ?? [];
  const commitmentByUser = new Map(
    commitments.map((c) => [c.user_id, c])
  );
  const houseById = new Map(houses.map((h) => [h.id, h]));

  const dischargedUserIds = new Set<string>();
  for (const r of dischargedRaw ?? []) {
    if (currentUser.workspace_id && !houseById.has(r.house_id)) continue;
    if (typeof r.user_id === "string" && r.status === "discharged") {
      dischargedUserIds.add(r.user_id);
    }
  }
  for (const r of dischargedRaw ?? []) {
    if (
      typeof r.user_id === "string" &&
      r.status !== "discharged" &&
      (!currentUser.workspace_id || houseById.has(r.house_id))
    ) {
      // An active/on-leave record means the user was reinstated —
      // their older discharged rows must not hide the resubmission.
      dischargedUserIds.delete(r.user_id);
    }
  }

  // Partition
  const pendingUsers = intakeUsers.filter(
    (u) =>
      (u.account_status ?? "active") !== "rejected" &&
      u.is_active !== false &&
      !commitmentByUser.has(u.id) &&
      !dischargedUserIds.has(u.id)
  );
  const approvedUsers = intakeUsers.filter(
    (u) =>
      (u.account_status ?? "active") !== "rejected" &&
      commitmentByUser.has(u.id)
  );
  const deniedUsers = intakeUsers.filter(
    (u) => u.account_status === "rejected"
  );

  const counts: Record<Tab, number> = {
    pending: pendingUsers.length,
    approved: approvedUsers.length,
    denied: deniedUsers.length,
  };

  // Only fetch intake-form payloads for the users we're about to render
  // to keep the page light.
  const visibleUsers =
    tab === "pending"
      ? pendingUsers
      : tab === "approved"
        ? approvedUsers
        : deniedUsers;

  const visibleIds = visibleUsers.map((u) => u.id);
  const { data: intakeForms } = await adminClient
    .from("intake_forms")
    .select("user_id, form_data, signatures, completed_at")
    .in("user_id", visibleIds.length > 0 ? visibleIds : ["none"])
    .eq("status", "completed");

  const intakeMap = new Map(
    (intakeForms ?? []).map((f) => [f.user_id, f])
  );

  // Workspace intake checklist steps + which are already checked off
  // per applicant (staff tick these during the in-person intake).
  const intakeSteps = (wsSettings?.intake_steps ?? []).filter(
    (s) => s.label?.trim()
  );
  const { data: checkoffs } =
    intakeSteps.length > 0
      ? await adminClient
          .from("intake_checkoffs")
          .select("user_id, step_id")
          .eq("workspace_id", currentUser.workspace_id ?? "")
          .in("user_id", visibleIds.length > 0 ? visibleIds : ["none"])
      : { data: [] };
  const checkedByUser = new Map<string, string[]>();
  for (const c of checkoffs ?? []) {
    const list = checkedByUser.get(c.user_id) ?? [];
    list.push(c.step_id as string);
    checkedByUser.set(c.user_id, list);
  }

  const tz = await getUserWorkspaceTimezone();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Intake Review</h1>
        <p className="text-muted-foreground">
          Review submitted applications, assign housing, or deny.
        </p>
      </div>

      {/* URL-driven tab strip — matches Activity / Notifications style. */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border/50 bg-muted/30 p-1">
        {TABS.map(({ value, label }) => {
          const isActive = value === tab;
          return (
            <Link
              key={value}
              href={buildTabHref(value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/60"
              )}
            >
              {label}
              <Badge variant={isActive ? "default" : "secondary"} className="ml-1">
                {counts[value]}
              </Badge>
            </Link>
          );
        })}
      </div>

      {visibleUsers.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">
              {tab === "pending" &&
                "No pending intake reviews. New applications will appear here when residents complete their intake form."}
              {tab === "approved" &&
                "No approved applications yet. Once you assign housing to a pending applicant they'll show here."}
              {tab === "denied" &&
                "No denied applications. Denied applicants are kept here for audit history."}
            </p>
          </CardContent>
        </Card>
      ) : tab === "pending" ? (
        // Pending: PDF-style review first; admin clicks Approve & Assign
        // to reveal the housing/rent config form, or Deny (reason dialog).
        visibleUsers.map((user) => {
          const intake = intakeMap.get(user.id);
          const fd = (intake?.form_data ?? {}) as Record<string, unknown>;
          const sigs = (intake?.signatures ?? {}) as Record<string, string>;
          const staffSignedOffAt =
            typeof fd.staff_signed_off_at === "string"
              ? (fd.staff_signed_off_at as string)
              : null;
          return (
            <Card key={user.id}>
              <CardContent className="pt-6">
                <ApplicationReview
                  userId={user.id}
                  userName={user.full_name}
                  email={user.email}
                  phone={user.phone}
                  submittedAt={intake?.completed_at ?? null}
                  houses={houses}
                  isAdmin={isAdmin}
                  formData={fd}
                  signatures={sigs}
                  staffSignedOffAt={staffSignedOffAt}
                  requireCommitment={requireCommitment}
                  facilityName={facilityName}
                  paymentDefaults={paymentConfig}
                  intakeSections={intakeSections}
                  intakeStandardForms={intakeStandardForms}
                />
                <div className="mt-4">
                  <IntakeChecklistPanel
                    residentUserId={user.id}
                    steps={intakeSteps}
                    checkedStepIds={checkedByUser.get(user.id) ?? []}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })
      ) : tab === "approved" ? (
        // Approved: compact row showing commitment status. Still exposes
        // Mark Complete for the awaiting-signature case so staff can
        // finalize on behalf of the resident.
        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {visibleUsers.map((user) => {
                const commit = commitmentByUser.get(user.id);
                const house = commit ? houseById.get(commit.house_id) : null;
                const awaitingSignature =
                  commit?.status === "pending_resident_signature";
                return (
                  <div
                    key={user.id}
                    className={cn(
                      "flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between",
                      awaitingSignature && "bg-yellow-50/60"
                    )}
                  >
                    <div>
                      <p className="font-medium">{user.full_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {user.email}
                        {house ? ` • ${house.name}` : ""}
                        {commit?.commitment_start_date
                          ? ` • Starts ${formatDateOnly(commit.commitment_start_date)}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {awaitingSignature ? (
                        <>
                          <Badge
                            variant="outline"
                            className="border-yellow-400 text-yellow-700"
                          >
                            Awaiting Resident Signature
                          </Badge>
                          {commit && !commit.parent_commitment_id && (
                            <>
                              <EditPendingCommitmentDialog
                                userId={user.id}
                                residentName={user.full_name}
                                current={{
                                  paymentFrequency:
                                    (commit.payment_frequency as
                                      | "weekly"
                                      | "monthly") ?? "monthly",
                                  rentAmount: Number(commit.rent_amount ?? 0),
                                  adminFee: Number(commit.admin_fee ?? 0),
                                  commitmentStartDate:
                                    (commit.commitment_start_date as string) ??
                                    getHouseToday(),
                                  commitmentTerm:
                                    (commit.commitment_term as string) ??
                                    "181 days",
                                  notes:
                                    (commit.notes as string | null) ?? null,
                                }}
                              />
                              <ResendCommitmentButton
                                userId={user.id}
                                userName={user.full_name}
                              />
                            </>
                          )}
                          <MarkCompleteButton
                            userId={user.id}
                            userName={user.full_name}
                          />
                        </>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-400 text-emerald-700"
                        >
                          Active
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        // Denied: compact row with submitted date and a muted look. No
        // actions — denied is terminal; recovery is a DB-level fix.
        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {visibleUsers.map((user) => {
                const intake = intakeMap.get(user.id);
                const u = user as typeof user & {
                  denial_reason?: string | null;
                  denied_at?: string | null;
                };
                return (
                  <div
                    key={user.id}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{user.full_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {user.email}
                        {intake?.completed_at
                          ? ` • Applied ${new Date(intake.completed_at).toLocaleDateString("en-US", { timeZone: tz })}`
                          : ""}
                        {u.denied_at
                          ? ` • Denied ${new Date(u.denied_at).toLocaleDateString("en-US", { timeZone: tz })}`
                          : ""}
                      </p>
                      {u.denial_reason?.trim() && (
                        <p className="mt-2 rounded-md border bg-muted/40 p-2 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Reason:</span>{" "}
                          {u.denial_reason}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="destructive">Denied</Badge>
                      {isAdmin && (
                        <ReopenButton userId={user.id} userName={user.full_name} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
