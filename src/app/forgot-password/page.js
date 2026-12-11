import { ForgotPassword } from "@/views/forms/PasswordForms";
import { pageTitle } from "@/i18n/server";

// tab title in the visitor's language
export const generateMetadata = pageTitle("titles.forgot");

export default function Page() {
  return <ForgotPassword />;
}
