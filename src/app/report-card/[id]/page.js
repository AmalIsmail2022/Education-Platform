import Guard from "@/components/Guard";
import ReportCard from "@/views/report/ReportCard";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.reportCard");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

// the student, their parents, the admin and the homeroom teacher (the API checks who)
export default function Page() {
  return (
    <Guard allow="anyone">
      <ReportCard />
    </Guard>
  );
}
