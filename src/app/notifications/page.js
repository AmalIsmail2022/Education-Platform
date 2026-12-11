import Guard from "@/components/Guard";
import NotificationsPage from "@/views/messages/NotificationsPage";
import { pageTitle } from "@/i18n/server";

export const generateMetadata = pageTitle("titles.notifications");
// waits for the saved login in the browser (Guard), so it is never instant by design
export const instant = false;

export default function Page() {
  return (
    <Guard allow="anyone">
      <NotificationsPage />
    </Guard>
  );
}
