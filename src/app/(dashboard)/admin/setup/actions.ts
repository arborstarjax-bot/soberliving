"use server";

import { err, ok } from "@/lib/action-result";
import type { ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { logActivity } from "@/lib/activity";
import { z } from "zod";
import { HOUSES_ACTIVE_TAG } from "@/lib/cached-dropdowns";
import { houseLimitFor } from "@/lib/billing";

const createHouseSchema = z.object({
  name: z.string().min(1, "House name is required").max(120),
});

/**
 * Wizard variant of house creation: same insert as the houses-page
 * action but returns the new house id instead of redirecting, so the
 * setup assistant can create several houses in a row and reference
 * them in later steps (check-in schedules).
 */
export async function createHouseInSetup(
  name: string
): Promise<ActionResult<{ id: string }>> {
  const user = await requireRole("admin");
  if (!user.workspace_id) return err("Not authorized");

  const parsed = createHouseSchema.safeParse({ name });
  if (!parsed.success) return err(parsed.error.issues[0].message);

  const adminClient = createAdminClient();

  const { data: wsBilling } = await adminClient
    .from("workspaces")
    .select("subscription_tier")
    .eq("id", user.workspace_id)
    .maybeSingle();
  const limit = houseLimitFor(
    (wsBilling?.subscription_tier as string | null) ?? null
  );
  if (limit !== null) {
    const { count } = await adminClient
      .from("houses")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", user.workspace_id)
      .eq("is_active", true);
    if ((count ?? 0) >= limit) {
      return err(
        `Your plan allows ${limit} house${limit === 1 ? "" : "s"} — upgrade in Workspace Settings → Billing to add more`
      );
    }
  }

  const { data: ws } = await adminClient
    .from("workspace_settings")
    .select("timezone")
    .eq("workspace_id", user.workspace_id)
    .maybeSingle();

  const { data, error } = await adminClient
    .from("houses")
    .insert({
      name: parsed.data.name,
      address: null,
      phone: null,
      capacity: 0,
      workspace_id: user.workspace_id,
      timezone:
        typeof ws?.timezone === "string" && ws.timezone
          ? ws.timezone
          : "America/New_York",
    })
    .select("id")
    .single();

  if (error) return err(error.message);

  await logActivity({
    houseId: data.id,
    actorId: user.id,
    eventType: "house_created",
    entityType: "house",
    entityId: data.id,
    description: `House "${parsed.data.name}" created by ${user.full_name}`,
  });

  revalidatePath("/houses");
  revalidateTag(HOUSES_ACTIVE_TAG, "max");
  return ok({ id: data.id as string });
}
