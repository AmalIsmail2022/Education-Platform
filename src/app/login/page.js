import Guard from "@/components/Guard";
import LoginForm from "@/views/forms/LoginForm";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.teacherLogin");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="guestTeacher">
      <LoginForm kind="teacher" />
    </Guard>
  );
}
