import Guard from "@/components/Guard";
import MessagesPage from "@/views/messages/MessagesPage";
import { pageTitle } from "@/i18n/server";

export const generateMetadata = pageTitle("titles.messages");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="anyone">
      <MessagesPage />
    </Guard>
  );
}
