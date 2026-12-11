import Profile from "@/views/profile/Profile";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.teacherProfile");

export default function Page() {
  return <Profile />;
}
