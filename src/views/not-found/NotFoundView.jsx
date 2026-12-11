"use client";
import Link from "next/link";
import "./notfound.css";
import { useT } from "@/i18n";

export default function NotFoundView() {
  const t = useT();
  return (
    <section className="not-found">
      <div className="not-found-title">404</div>
      <h1 className="not-found-text">{t("notFound.text")}</h1>
      <Link className="not-found-link" href="/">
        {t("notFound.home")}
      </Link>
    </section>
  );
}
