import StudentRegister from "@/views/forms/StudentRegister";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.studentRegister");

export default function Page() {
  return <StudentRegister />;
}
