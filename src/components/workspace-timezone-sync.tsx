import { getWorkspaceSettings } from "@/lib/workspace";
import { TimezoneSync } from "@/components/timezone-sync";

/**
 * Server wrapper: fetches the workspace timezone and syncs it into the
 * client render-timezone slot. Drop into any authenticated layout with
 * the user's workspace_id.
 */
export async function WorkspaceTimezoneSync({
  workspaceId,
}: {
  workspaceId: string | null | undefined;
}) {
  if (!workspaceId) return null;
  const settings = await getWorkspaceSettings(workspaceId);
  return <TimezoneSync timezone={settings?.timezone} />;
}
