import StudentPostDetails from "@/views/post-details/StudentPostDetails";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.answer");

export default function Page() {
  return <StudentPostDetails />;
}
