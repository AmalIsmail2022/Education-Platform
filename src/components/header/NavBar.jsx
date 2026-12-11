"use client";
import Link from "next/link";
import { useT } from "@/i18n";

// middle of the header: links for everyone (same look as the login links)
export default function NavBar({ scroll }) {
  const t = useT();
  return (
    <nav>
      <ul className="nav-links">
        <Link href="/courses" className={scroll ? "header-right-link" : "dark2"}>
          <i className="bi bi-collection-play"></i> {t("header.courses")}
        </Link>
      </ul>
    </nav>
  );
}
