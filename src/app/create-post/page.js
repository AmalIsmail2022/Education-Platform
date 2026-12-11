import Guard from "@/components/Guard";
import CreatePostForm from "@/views/create-post/CreatePostForm";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.newLesson");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="publisher">
      <CreatePostForm kind="lesson" />
    </Guard>
  );
}
