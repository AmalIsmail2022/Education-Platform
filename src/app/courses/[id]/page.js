import CoursePage from "@/views/courses/CoursePage";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.course");

export default function Page() {
  return <CoursePage />;
}
