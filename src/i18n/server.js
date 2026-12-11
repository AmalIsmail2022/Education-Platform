import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, translate } from "./core";

// the visitor's language from the "lang" cookie (set by the header switch)
export async function getLang() {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(value) ? value : "en";
}

// page <title> in the visitor's language: export const generateMetadata = pageTitle("titles.login")
export function pageTitle(key) {
  return async function generateMetadata() {
    return { title: translate(await getLang(), key) };
  };
}

// for layouts that set a title: keep the site's "<page> | <brand>" template
// for the pages inside them (a layout's own title would otherwise replace it);
// the default itself still gets the root layout's template
export function sectionTitle(key) {
  return async function generateMetadata() {
    const lang = await getLang();
    return {
      title: {
        default: translate(lang, key),
        template: `%s | ${translate(lang, "brand.name")}`,
      },
    };
  };
}
