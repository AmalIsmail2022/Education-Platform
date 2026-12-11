import Guard from "@/components/Guard";
import ClassesPage from "@/views/admin/ClassesPage";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.classes");
// admin-only (the Guard waits for the saved login), never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="admin">
      <ClassesPage />
    </Guard>
  );
}
