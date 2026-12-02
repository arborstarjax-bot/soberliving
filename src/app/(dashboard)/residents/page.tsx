import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAccessibleHouseFilter } from "@/lib/permissions";
import { ListSkeleton } from "@/components/ui/skeleton";
import { CreateUserDialog } from "../users/create-user-dialog";
import { ResidentsTabsSection } from "./residents-tabs-section";
import { ResidentsSearch } from "./residents-search";

/**
 * Residents page shell. Header, active-count badge, and Create User
 * dialog render immediately. The four-tab data gather (residents +
 * staff + intake funnel + check-ins) is deferred behind a
 * `<Suspense>` boundary so the page feels instant even when one of
 * those joins is slow.
 *
 * We still run a tiny `count`-only query at the top of the page to
 * render "{N} active residents" without waiting for the full tabs
 * payload — that lookup is an index-only scan and returns in
 * single-digit ms.
 */
export default async function ResidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string }>;
}) {
  const user = await requireAuth();
  const isStaff = user.role === "admin" || user.role === "manager";
  const { q, tab } = await searchParams;
  const query = (q ?? "").trim();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Residents</h1>
          <Suspense
            fallback={
              <p className="text-muted-foreground">Loading residents…</p>
            }
          >
            <ActiveCountLine user={user} />
          </Suspense>
        </div>
        {isStaff && (
          <Suspense fallback={null}>
            <CreateUserDialogSection user={user} />
          </Suspense>
        )}
      </div>

      {isStaff && <ResidentsSearch defaultValue={query} />}

      <Suspense
        fallback={<ListSkeleton rows={6} rowClassName="h-20 w-full" />}
      >
        <ResidentsTabsSection user={user} searchQuery={query} initialTab={tab ?? null} />
      </Suspense>
    </div>
  );
}

async function ActiveCountLine({
  user,
}: {
  user: Awaited<ReturnType<typeof requireAuth>>;
}) {
  const supabase = await createClient();
  const houseFilter = getAccessibleHouseFilter(user);
  // Cap the row fetch at 501 rows and display "500+" beyond that.
  // Swapping off `count: "exact", head: true` avoids the full-table
  // COUNT aggregate that grows linearly with the residents table.
  const CAP = 500;
  let q = supabase
    .from("residents")
    .select("id")
    .eq("status", "active")
    .limit(CAP + 1);
  if (houseFilter) q = q.in("house_id", houseFilter);
  const { data } = await q;
  const n = data?.length ?? 0;
  return (
    <p className="text-muted-foreground">
      {n > CAP ? `${CAP}+` : n} active residents
    </p>
  );
}

async function CreateUserDialogSection({
  user,
}: {
  user: Awaited<ReturnType<typeof requireAuth>>;
}) {
  // The Create User dialog needs the list of houses for its house
  // dropdown. Fetch only what the dialog needs — much lighter than
  // the full ResidentsTabs payload.
  const supabase = await createClient();
  const houseFilter = getAccessibleHouseFilter(user);
  let q = supabase
    .from("houses")
    .select("id, name, address")
    .eq("is_active", true)
    .order("name");
  if (houseFilter) q = q.in("id", houseFilter);
  const { data: houses } = await q;
  return <CreateUserDialog houses={houses ?? []} />;
}
