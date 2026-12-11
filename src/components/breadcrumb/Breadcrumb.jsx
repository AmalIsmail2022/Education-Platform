"use client";
import Link from "next/link";
import "./breadcrumb.css";
import { useLang, useT } from "@/i18n";

// Home › Courses › Physics. `items`: [{ href, label }]; the last one is the
// current page (no link). Home is added in front.
export default function Breadcrumb({ items, variant }) {
  const t = useT();
  // the arrow points the reading way
  const chevron = useLang() === "ar" ? "bi-chevron-left" : "bi-chevron-right";
  const all = [{ href: "/", label: t("breadcrumb.home"), icon: "bi-house-door" }, ...items];
  return (
    <nav className={`breadcrumb${variant ? ` breadcrumb-${variant}` : ""}`} aria-label={t("breadcrumb.label")}>
      <ol>
        {all.map((item, i) => {
          const last = i === all.length - 1;
          return (
            <li key={`${item.href}-${i}`}>
              {last ? (
                <span aria-current="page">{item.label}</span>
              ) : (
                <Link href={item.href} onClick={item.onClick}>
                  {item.icon && <i className={`bi ${item.icon}`}></i>} {item.label}
                </Link>
              )}
              {!last && <i className={`bi ${chevron} breadcrumb-sep`} aria-hidden="true"></i>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
