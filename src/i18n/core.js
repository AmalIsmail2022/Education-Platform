// Translation helpers usable anywhere: server components (page titles, 404),
// Redux thunks and components. The React hooks live in ./index.js.
import en from "./en";
import ar from "./ar";

export const LANGS = ["en", "ar"];
export const LANG_COOKIE = "lang";
const dictionaries = { en, ar };
const locales = { en: "en-US", ar: "ar-EG" };

export const isLang = (value) => LANGS.includes(value);
export const dirOf = (lang) => (lang === "ar" ? "rtl" : "ltr");

// language for code outside React components (Redux thunks, toasts); kept in
// step with the store by StoreProvider
let current = "en";
export function setCurrentLang(lang) {
  current = lang;
}

// "Hello {name}" + { name: "Sara" } -> "Hello Sara"
function fill(text, vars) {
  return vars ? text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`) : text;
}

export function translate(lang, key, vars) {
  const text = dictionaries[lang]?.[key] ?? en[key] ?? key;
  return fill(text, vars);
}

// outside components (thunks)
export const t = (key, vars) => translate(current, key, vars);

/* ---------- messages that come from the API (always English) ---------- */

// Joi validation errors look like: "title" is required
const joiRules = [
  [/^"(.+)" is required$/, "joi.required"],
  [/^"(.+)" is not allowed to be empty$/, "joi.required"],
  [/^"(.+)" must be a valid email$/, "joi.email"],
  [/^"(.+)" length must be at least (\d+) characters long$/, "joi.min"],
  [/^"(.+)" length must be less than or equal to (\d+) characters long$/, "joi.max"],
  [/^"(.+)" is not allowed$/, "joi.notAllowed"],
  [/^"(.+)" must be one of .*$/, "joi.oneOf"],
  [/^"(.+)" .*$/, "joi.invalid"],
];

export function serverText(message, lang = current) {
  if (!message) return translate(lang, "errors.unknown");
  const exact = dictionaries[lang].server?.[message];
  if (exact) return exact;
  if (lang === "en") return message;

  const field = (name) => dictionaries[lang].fields?.[name] ?? name;
  for (const [pattern, key] of joiRules) {
    const m = message.match(pattern);
    if (m) return translate(lang, key, { field: field(m[1]), n: m[2] });
  }
  let m = message.match(/^this (\w+) is already taken$/);
  if (m) return translate(lang, "errors.taken", { field: field(m[1]) });
  m = message.match(/^(.+) can log in now$/);
  if (m) return translate(lang, "admin.canLogin", { name: m[1] });
  m = message.match(/^(.+) can no longer log in$/);
  if (m) return translate(lang, "admin.cannotLogin", { name: m[1] });
  if (/^not found - /.test(message)) return translate(lang, "errors.notFound");
  if (/Network Error|timeout/i.test(message)) return translate(lang, "errors.network");
  return message;
}

// the toast text for a failed axios request
export function errorText(error) {
  return serverText(error.response?.data?.message || error.message);
}

/* ---------- dates ---------- */

export function formatDate(date, lang = current) {
  if (!date) return "";
  return new Date(date).toLocaleDateString(locales[lang], {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

const units = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

// "5 minutes ago" / "منذ ٥ دقائق" (Intl handles the Arabic plural forms)
export function timeAgo(date, lang = current) {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locales[lang], { numeric: "auto" });
  for (const [unit, size] of units) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit);
  }
  return rtf.format(0, "second");
}
