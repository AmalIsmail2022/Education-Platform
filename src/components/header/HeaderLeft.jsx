"use client";
import Link from "next/link";
import Logo from "@/components/logo/Logo";
import { useT } from "@/i18n";

export default function HeaderLeft() {
  const t = useT();
  return (
    <div className="header-left">
      <Link href="/" className="header-logo" aria-label={t("brand.name")}>
        <Logo size={48} />
      </Link>
    </div>
  );
}
