import { sectionTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = sectionTitle("titles.admin");
// admin pages wait for the saved login in the browser, so they are never instant by design
export const instant = false;

// Every admin page wraps itself in <Guard allow="admin">: a Guard here in the
// layout left the pages blank in production builds (next start), because the
// page segment never rendered after the Guard first returned null.
export default function AdminLayout({ children }) {
  return children;
}
