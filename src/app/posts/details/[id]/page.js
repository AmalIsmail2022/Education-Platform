import PostDetails from "@/views/post-details/PostDetails";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.lesson");

export default function Page() {
  return <PostDetails />;
}
