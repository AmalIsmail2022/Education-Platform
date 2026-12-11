import Guard from "@/components/Guard";
import Register from "@/views/forms/Register";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.teacherRegister");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="guestTeacher">
      <Register />
    </Guard>
  );
}
