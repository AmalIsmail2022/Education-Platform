import Guard from "@/components/Guard";
import { ApplicationPage } from "@/views/admin/ApplicationsPage";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.application");
// admin-only (the Guard waits for the saved login), never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="admin">
      <ApplicationPage />
    </Guard>
  );
}
