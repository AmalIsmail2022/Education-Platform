import ContactUs from "@/views/contactus/ContactUs";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.contact");

export default function Page() {
  return <ContactUs />;
}
