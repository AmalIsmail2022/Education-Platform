import StudentProfile from "@/views/profile/StudentProfile";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.studentProfile");

export default function Page() {
  return <StudentProfile />;
}
