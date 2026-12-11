import CertificatePage from "@/views/quiz/CertificatePage";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.certificate");
// loads the certificate in the browser
export const instant = false;

export default function Page() {
  return <CertificatePage />;
}
