import Guard from "@/components/Guard";
import { StudentDashboard } from "@/views/dashboard/Dashboards";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.dashboard");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="student">
      <StudentDashboard />
    </Guard>
  );
}
