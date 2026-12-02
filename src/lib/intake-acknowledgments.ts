import "server-only";

import { createAdminClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Required vault documents in a workspace that the user has not yet
 * acknowledged. These are part of onboarding even though staff review
 * uses `users.intake_completed` to mean "application submitted".
 */
export async function getPendingIntakeAckDocumentIds(
  userId: string,
  workspaceId: string | null,
  adminClient?: SupabaseClient
): Promise<string[]> {
  if (!workspaceId) return [];
  const admin = adminClient ?? createAdminClient();

  const { data: requiredDocs } = await admin
    .from("documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("document_type", "vault")
    .eq("requires_intake_ack", true);

  const docIds = (requiredDocs ?? []).map((d) => d.id as string);
  if (docIds.length === 0) return [];

  const { data: acknowledgments } = await admin
    .from("document_acknowledgments")
    .select("document_id")
    .eq("user_id", userId)
    .in("document_id", docIds);

  const acknowledged = new Set(
    (acknowledgments ?? []).map((a) => a.document_id as string)
  );
  return docIds.filter((id) => !acknowledged.has(id));
}

export async function hasPendingIntakeAcknowledgments(
  userId: string,
  workspaceId: string | null,
  adminClient?: SupabaseClient
): Promise<boolean> {
  return (await getPendingIntakeAckDocumentIds(userId, workspaceId, adminClient))
    .length > 0;
}
