import Guard from "@/components/Guard";
import { MyAttendancePage } from "@/views/schedule/SchedulePages";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.myAttendance");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="student">
      <MyAttendancePage />
    </Guard>
  );
}
