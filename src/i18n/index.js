"use client";
import { useCallback } from "react";
import { useSelector } from "react-redux";
import { translate, formatDate, timeAgo } from "./core";

export * from "./core";

// in components: const t = useT(); t("login.title")
export function useT() {
  const lang = useLang();
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}

export function useLang() {
  return useSelector((state) => state.ui.lang);
}

// data with an optional Arabic copy (course.titleAr, subject.titleAr...):
// const pick = usePick(); pick(course, "title") -> Arabic on the Arabic site
// when there is one, otherwise the English value
export function usePick() {
  const lang = useLang();
  return useCallback((obj, field) => (lang === "ar" && obj?.[`${field}Ar`]) || obj?.[field] || "", [lang]);
}

// date helpers bound to the current language, for components
export function useDates() {
  const lang = useLang();
  return {
    date: (value) => formatDate(value, lang),
    ago: (value) => timeAgo(value, lang),
  };
}
