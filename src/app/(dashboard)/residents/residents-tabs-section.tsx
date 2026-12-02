import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { SessionUser } from "@/lib/types";
import { getAccessibleHouseFilter } from "@/lib/permissions";
import { getDaysSober } from "@/lib/milestones";
import { getHouseToday } from "@/lib/timezone";
import { getCheckInBatches } from "../check-ins/actions";
import { ResidentsTabs } from "./residents-tabs";
import {
  normalizeIntakeSections,
  normalizeIntakeStandardForms,
} from "@/lib/intake-config";
import { getWorkspace, getWorkspaceSettings, getWorkspacePaymentConfig } from "@/lib/workspace";

/**
 * Heavy data gather for the Residents page. Rendered inside a
 * `<Suspense>` boundary by `page.tsx` so the header + Create User
 * button paint immediately while this streams in.
 *
 * Cursor pagination for the Active Residents tab is intentionally
 * deferred: the existing `ResidentsTabs` client component renders
 * four cross-cutting tabs (Current / Staff / Intake funnel /
 * Check-ins) from a single prop payload, so URL-driven pagination
 * would need to be wired through each tab. Shipping the streaming
 * shell first (the big perceived-speed win) and leaving the in-tab
 * pagination for a focused follow-up PR on this page specifically.
 */
export async function ResidentsTabsSection({
  user,
  searchQuery = "",
  initialTab = null,
}: {
  user: SessionUser;
  searchQuery?: string;
  initialTab?: string | null;
}) {
  const supabase = await createClient();
  const houseFilter = getAccessibleHouseFilter(user);
  const isAdmin = user.role === "admin";
  const isStaff = user.role === "admin" || user.role === "manager";

  let residentsQuery = supabase
    .from("residents")
    .select(
      "id, full_name, phone, status, move_in_date, sobriety_date, house_id, user_id, houses(name)"
    )
    .order("full_name");
  if (houseFilter) {
    residentsQuery = residentsQuery.in("house_id", houseFilter);

  if (searchQuery) {
    const safe = searchQuery.replace(/[%,().]/g, "");
    if (safe) {
      residentsQuery = residentsQuery.or(
        `full_name.ilike.%${safe}%,phone.ilike.%${safe}%`
      );
    }
  }
  }

  let housesQuery = supabase
    .from("houses")
    .select("id, name, address")
    .eq("is_active", true)
    .order("name");
  if (houseFilter) {
    housesQuery = housesQuery.in("id", houseFilter);
  }

  type RawStaffUser = {
    id: string;
    full_name: string;
    email: string;
    is_active: boolean;
    user_roles: { role: string } | Array<{ role: string }> | null;
    manager_house_assignments: Array<{
      house_id: string;
      houses: { name: string } | null;
      unassigned_at: string | null;
    }>;
  };
  let staffQuery = isStaff
    ? supabase
        .from("users")
        .select(
          "id, full_name, email, is_active, user_roles(role), manager_house_assignments(house_id, houses(name), unassigned_at)"
        )
        .order("full_name")
    : null;
  if (staffQuery && user.workspace_id) {
    staffQuery = staffQuery.eq("workspace_id", user.workspace_id);
  }

  const adminClient = isStaff ? createAdminClient() : null;
  let intakeUsersQuery =
    isStaff && adminClient
      ? adminClient
          .from("users")
          .select(
            "id, full_name, email, phone, intake_completed, commitment_signed, is_active, account_status, denial_reason, denied_at, created_at, user_roles(role)"
          )
          .eq("commitment_signed", false)
          .eq("is_active", true)
          .order("created_at", { ascending: false })
      : null;
  if (intakeUsersQuery && user.workspace_id) {
    intakeUsersQuery = intakeUsersQuery.eq("workspace_id", user.workspace_id);
  }

  const checkInBatchesPromise = isStaff ? getCheckInBatches() : null;

  const nullRes = Promise.resolve({ data: null });

  const bedAssignmentsQuery = supabase
    .from("bed_assignments")
    .select("resident_id, bed:beds(label, room:rooms(name))")
    .is("end_date", null);

  const [
    { data: residents },
    { data: houses },
    staffRes,
    intakeUsersRes,
    checkInBatchesResult,
    { data: bedAssignments },
  ] = await Promise.all([
    residentsQuery,
    housesQuery,
    staffQuery ?? nullRes,
    intakeUsersQuery ?? nullRes,
    checkInBatchesPromise ?? Promise.resolve(null),
    bedAssignmentsQuery,
  ]);

  type BedAssignmentRow = {
    resident_id: string;
    bed: { label: string; room: { name: string } | null } | null;
  };
  const bedMap = new Map<string, string>();
  for (const ba of (bedAssignments ?? []) as unknown as BedAssignmentRow[]) {
    if (!ba.bed) continue;
    const roomName = ba.bed.room?.name ?? "";
    const label = roomName
      ? `${roomName} — ${ba.bed.label}`
      : ba.bed.label;
    bedMap.set(ba.resident_id, label);
  }

  const rawStaffUsers = (staffRes.data as RawStaffUser[] | null) ?? [];

  const normalizedResidents = (residents ?? []).map((r) => ({
    id: r.id,
    full_name: r.full_name,
    phone: (r as Record<string, unknown>).phone as string | null,
    status: r.status,
    move_in_date: r.move_in_date,
    sobriety_date: r.sobriety_date,
    house_id: r.house_id,
    user_id: (r as Record<string, unknown>).user_id as string | null,
    house_name:
      (r.houses as unknown as { name: string } | null)?.name ?? "Unknown",
    days_sober: r.sobriety_date ? getDaysSober(r.sobriety_date) : null,
    bed_label: bedMap.get(r.id) ?? null,
  }));

  const normalizedStaff = rawStaffUsers
    .filter((u) => {
      const roles = u.user_roles;
      const role = Array.isArray(roles) ? roles[0]?.role : roles?.role;
      return role === "admin" || role === "manager";
    })
    .map((u) => {
      const roles = u.user_roles;
      const role =
        (Array.isArray(roles) ? roles[0]?.role : roles?.role) ?? "resident";
      const activeAssignments = (u.manager_house_assignments ?? []).filter(
        (a) => !a.unassigned_at
      );
      const matchingResident = normalizedResidents.find(
        (r) => r.user_id === u.id
      );
      return {
        id: u.id,
        user_id: u.id,
        full_name: u.full_name,
        email: u.email,
        role,
        is_active: u.is_active,
        assigned_house_ids: activeAssignments.map((a) => a.house_id),
        assigned_house_names: activeAssignments
          .map((a) => a.houses?.name ?? "")
          .filter(Boolean),
        is_also_resident: !!matchingResident,
        resident_id: matchingResident?.id ?? null,
      };
    });

  const intakeInvited: Array<{
    id: string;
    full_name: string;
    email: string;
    createdAt: string;
  }> = [];
  const intakeInProgress: Array<{
    id: string;
    full_name: string;
    email: string;
    lastUpdatedAt: string | null;
  }> = [];
  const intakePending: Array<{
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    created_at: string;
    intakeFormData: Record<string, unknown>;
    intakeSignatures: Record<string, string>;
    staffSignedOffAt: string | null;
    completedAt: string | null;
  }> = [];
  const intakeAwaiting: Array<{
    id: string;
    full_name: string;
    email: string;
    commitment: {
      paymentFrequency: "weekly" | "monthly";
      rentAmount: number;
      adminFee: number;
      commitmentStartDate: string;
      commitmentTerm: string;
      notes: string | null;
      isAmendment: boolean;
    } | null;
  }> = [];
  let intakeDenied: Array<{
    id: string;
    full_name: string;
    email: string;
    denialReason: string | null;
    deniedAt: string | null;
  }> = [];

  if (isAdmin && adminClient) {
    type IntakeUser = {
      id: string;
      full_name: string;
      email: string;
      phone: string | null;
      intake_completed: boolean;
      account_status: string | null;
      denial_reason: string | null;
      denied_at: string | null;
      created_at: string;
      user_roles: { role: string } | Array<{ role: string }> | null;
    };
    const rawIntakeUsers = (intakeUsersRes.data as IntakeUser[] | null) ?? [];
    const intakeUsers = rawIntakeUsers.filter((u) => {
      const roles = u.user_roles;
      const role = Array.isArray(roles) ? roles[0]?.role : roles?.role;
      return role === "resident" || role == null;
    });

    const deniedUsers = intakeUsers.filter(
      (u) => u.account_status === "rejected"
    );
    const activeIntakeUsers = intakeUsers.filter(
      (u) => u.account_status !== "rejected"
    );
    const activeIntakeIds = activeIntakeUsers.map((u) => u.id);

    const [{ data: existingCommitments }, { data: intakeForms }] =
      await Promise.all([
        adminClient
          .from("house_commitments")
          .select(
            "user_id, status, payment_frequency, rent_amount, admin_fee, commitment_start_date, commitment_term, notes, parent_commitment_id"
          )
          .in(
            "user_id",
            activeIntakeIds.length > 0 ? activeIntakeIds : ["none"]
          ),
        adminClient
          .from("intake_forms")
          .select("user_id, form_data, signatures, completed_at, status, updated_at")
          .in(
            "user_id",
            activeIntakeIds.length > 0 ? activeIntakeIds : ["none"]
          ),
      ]);

    const commitmentByUser = new Map(
      (existingCommitments ?? []).map((c) => [c.user_id, c])
    );
    const intakeFormByUser = new Map(
      (intakeForms ?? []).map((f) => [f.user_id, f])
    );

    for (const u of activeIntakeUsers) {
      const commitment = commitmentByUser.get(u.id);
      const form = intakeFormByUser.get(u.id);

      if (commitment?.status === "pending_resident_signature") {
        intakeAwaiting.push({
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          commitment: {
            paymentFrequency:
              ((commitment.payment_frequency as
                | "weekly"
                | "monthly"
                | null) ?? "monthly"),
            rentAmount: Number(commitment.rent_amount ?? 0),
            adminFee: Number(commitment.admin_fee ?? 0),
            commitmentStartDate:
              (commitment.commitment_start_date as string | null) ??
              getHouseToday(),
            commitmentTerm:
              (commitment.commitment_term as string | null) ?? "181 days",
            notes: (commitment.notes as string | null) ?? null,
            isAmendment: Boolean(commitment.parent_commitment_id),
          },
        });
        continue;
      }
      if (commitment && commitment.status !== "cancelled") {
        continue;
      }
      if (u.intake_completed && form?.status === "completed") {
        const fd = (form.form_data ?? {}) as Record<string, unknown>;
        const staffSignedOffAt =
          typeof fd.staff_signed_off_at === "string"
            ? (fd.staff_signed_off_at as string)
            : null;
        intakePending.push({
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          phone: u.phone ?? null,
          created_at: u.created_at,
          intakeFormData: fd,
          intakeSignatures:
            ((form as { signatures?: Record<string, string> | null })
              .signatures ?? {}) as Record<string, string>,
          staffSignedOffAt,
          completedAt: form.completed_at ?? null,
        });
        continue;
      }
      if (form && form.status !== "completed") {
        intakeInProgress.push({
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          lastUpdatedAt:
            (form as { updated_at?: string | null }).updated_at ?? null,
        });
        continue;
      }
      intakeInvited.push({
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        createdAt: u.created_at,
      });
    }

    intakeDenied = deniedUsers.map((u) => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      denialReason: u.denial_reason,
      deniedAt: u.denied_at,
    }));
  }

  type CheckInBatch = {
    id: string;
    createdBy: string;
    houseNames: string;
    houseIds: string[];
    createdAt: string;
    completedCount: number;
    totalCount: number;
    responses: Array<{
      id: string;
      residentName: string;
      status: string;
      completedAt: string | null;
      formData: Record<string, unknown> | null;
      houseId: string;
    }>;
  };
  const checkInBatches: CheckInBatch[] =
    (checkInBatchesResult as { batches?: CheckInBatch[] } | null)?.batches ??
    [];

  // Query for resent applications pending admin review
  type ResentApp = {
    id: string;
    full_name: string;
    email: string;
    intake_completed: boolean;
    application_resent: boolean;
  };
  let resentApplications: Array<{
    userId: string;
    full_name: string;
    email: string;
    status: "awaiting_completion" | "pending_review";
    intakeFormData: Record<string, unknown> | null;
    intakeSignatures: Record<string, string> | null;
    completedAt: string | null;
    residentId: string | null;
    houseName: string | null;
  }> = [];

  if (isAdmin && adminClient) {
    let resentUsersQuery = adminClient
      .from("users")
      .select("id, full_name, email, intake_completed, application_resent")
      .eq("application_resent", true)
      .eq("is_active", true);
    if (user.workspace_id) {
      resentUsersQuery = resentUsersQuery.eq("workspace_id", user.workspace_id);
    }
    const { data: resentUsers } = await resentUsersQuery;

    const typedResentUsers = (resentUsers ?? []) as ResentApp[];

    if (typedResentUsers.length > 0) {
      const resentIds = typedResentUsers.map((u) => u.id);
      const [{ data: resentForms }, { data: resentResidents }] =
        await Promise.all([
          adminClient
            .from("intake_forms")
            .select("user_id, form_data, signatures, completed_at, status")
            .in("user_id", resentIds),
          adminClient
            .from("residents")
            .select("id, user_id, house_id, houses(name)")
            .in("user_id", resentIds)
            .eq("status", "active"),
        ]);

      const resentFormMap = new Map(
        (resentForms ?? []).map((f) => [f.user_id, f])
      );
      const resentResidentMap = new Map(
        (resentResidents ?? []).map((r) => [
          r.user_id,
          {
            residentId: r.id,
            houseName:
              (r.houses as unknown as { name: string } | null)?.name ?? null,
          },
        ])
      );

      resentApplications = typedResentUsers.map((u) => {
        const form = resentFormMap.get(u.id);
        const res = resentResidentMap.get(u.id);
        const isCompleted =
          u.intake_completed && form?.status === "completed";
        return {
          userId: u.id,
          full_name: u.full_name,
          email: u.email,
          status: isCompleted
            ? ("pending_review" as const)
            : ("awaiting_completion" as const),
          intakeFormData: isCompleted
            ? ((form?.form_data ?? {}) as Record<string, unknown>)
            : null,
          intakeSignatures: isCompleted
            ? ((
                (form as { signatures?: Record<string, string> | null })
                  ?.signatures ?? {}
              ) as Record<string, string>)
            : null,
          completedAt: form?.completed_at ?? null,
          residentId: res?.residentId ?? null,
          houseName: res?.houseName ?? null,
        };
      });
    }
  }

  const wsSettings = user.workspace_id
    ? await getWorkspaceSettings(user.workspace_id)
    : null;
  const paymentConfig = user.workspace_id
    ? await getWorkspacePaymentConfig(user.workspace_id)
    : null;
  const requireCommitment = wsSettings?.require_commitment !== false;
  const requireApplication = wsSettings?.require_application !== false;
  const ws = user.workspace_id ? await getWorkspace(user.workspace_id) : null;
  const facilityName = ws?.name ?? "Sober Living";
  const intakeSections = normalizeIntakeSections(wsSettings?.intake_sections);
  const intakeStandardForms = normalizeIntakeStandardForms(
    wsSettings?.intake_standard_forms
  );

  return (
    <ResidentsTabs
      initialTab={initialTab}
      paymentDefaults={paymentConfig}
      houses={houses ?? []}
      residents={normalizedResidents}
      staffUsers={normalizedStaff}
      isAdmin={isAdmin}
      isStaff={isStaff}
      intakeInvited={intakeInvited}
      intakeInProgress={intakeInProgress}
      intakePending={intakePending}
      intakeAwaiting={intakeAwaiting}
      intakeDenied={intakeDenied}
      checkInBatches={checkInBatches}
      requireCommitment={requireCommitment}
      requireApplication={requireApplication}
      facilityName={facilityName}
      intakeSections={intakeSections}
      intakeStandardForms={intakeStandardForms}
      resentApplications={resentApplications}
    />
  );
}
