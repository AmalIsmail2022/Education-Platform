"use client";
import Loader from "./Loader";
import { useT } from "@/i18n";

// full-page loader with the "Loading…" text in the visitor's language
export default function PageLoader() {
  const t = useT();
  return <Loader page label={t("common.loading")} />;
}
