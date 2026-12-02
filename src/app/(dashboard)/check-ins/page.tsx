import { redirect } from "next/navigation";

/**
 * Check-ins live as a tab inside the Residents hub — there is no
 * standalone page. This route exists so old links/bookmarks land on
 * the right tab instead of a bare 404.
 */
export default function CheckInsPage() {
  redirect("/residents?tab=checkins");
}
