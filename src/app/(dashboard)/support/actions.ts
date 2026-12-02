"use server";
import { err, okVoid, type ActionResult } from "@/lib/action-result";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email";
import { z } from "zod";

const bugReportSchema = z.object({
  category: z.enum(["bug", "help", "feedback"]),
  subject: z.string().min(3).max(200),
  details: z.string().min(10).max(5000),
});

// App-store support channel: every logged-in user can file a bug /
// help request / feedback. Delivered via Resend to the address in
// NEXT_PUBLIC_SUPPORT_EMAIL when configured; otherwise to the
// workspace owner's email so reports reach whoever runs the workspace
// rather than any hardcoded inbox.
async function resolveSupportInbox(user: {
  workspace_id: string | null;
  email?: string | null;
}): Promise<string | null> {
  const configured = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  if (configured) return configured;
  if (user.workspace_id) {
    const admin = createAdminClient();
    const { data: ws } = await admin
      .from("workspaces")
      .select("owner_id")
      .eq("id", user.workspace_id)
      .maybeSingle();
    if (ws?.owner_id) {
      const { data: owner } = await admin
        .from("users")
        .select("email")
        .eq("id", ws.owner_id)
        .maybeSingle();
      if (owner?.email) return owner.email as string;
    }
  }
  return user.email ?? null;
}

export async function submitBugReport(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const user = await requireAuth();

  const parsed = bugReportSchema.safeParse({
    category: formData.get("category"),
    subject: formData.get("subject"),
    details: formData.get("details"),
  });
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? "Invalid report");
  }

  const { category, subject, details } = parsed.data;
  const label =
    category === "bug" ? "Bug report" : category === "help" ? "Help request" : "Feedback";

  const body = [
    `${label} — Sober Living app`,
    "",
    `From: ${user.full_name || "Unknown user"} <${user.email ?? "no-email"}>`,
    `User ID: ${user.id}`,
    `Role: ${user.role}`,
    `Page: ${(formData.get("page") as string) || "n/a"}`,
    "",
    `Subject: ${subject}`,
    "",
    details,
  ].join("\n");

  const inbox = await resolveSupportInbox(user);
  if (!inbox) {
    return err("Support is not configured for this workspace yet — please contact your house manager directly.");
  }

  const result = await sendEmail({
    to: inbox,
    subject: `[Sober Living ${label}] ${subject}`,
    text: body,
  });
  if (result.error) return err(result.error);
  return okVoid();
}
