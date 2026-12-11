import CoursesPage from "@/views/courses/CoursesPage";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.courses");

export default function Page() {
  return <CoursesPage />;
}
