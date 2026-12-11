"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import "./header.css";
import HeaderLeft from "./HeaderLeft";
import NavBar from "./NavBar";
import HeaderRight, { GuestLinks } from "./HeaderRight";
import { useT } from "@/i18n";

export default function Header() {
  const t = useT();
  const [scroll, setScroll] = useState(false);
  // phones: the course link and the login links fold into a menu
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState(pathname);
  // close the menu after moving to another page
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenu(false);
  }

  useEffect(() => {
    const onScroll = () => setScroll(window.scrollY > 100);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="header-container">
      <header className={`header${scroll ? " header-scrolled" : ""}`}>
        <HeaderLeft scroll={scroll} />
        <div className={`header-drawer${menu ? " open" : ""}`}>
          <NavBar scroll={scroll} />
          <GuestLinks scroll={scroll} />
        </div>
        <HeaderRight scroll={scroll} />
        <button
          type="button"
          className="header-menu"
          aria-label={t("header.menu")}
          aria-expanded={menu}
          onClick={() => setMenu((open) => !open)}
        >
          <i className={menu ? "bi bi-x-lg" : "bi bi-list"}></i>
        </button>
      </header>
    </div>
  );
}
