"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSelector, useDispatch } from "react-redux";
import { logoutUser } from "@/redux/apiCalls/authApicalls";
import { logoutStudent } from "@/redux/apiCalls/studentApicalls";
import { logoutParent } from "@/redux/apiCalls/parentApicalls";
import { uiActions } from "@/redux/slices/uiSlice";
import { useLang, useT } from "@/i18n";
import NotificationBell from "./NotificationBell";
import useHydrated from "@/utils/useHydrated";

// first letters of the name, shown when there is no photo (parents never have one)
const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function Avatar({ name, photo, size }) {
  return photo ? (
    <img src={photo} alt="" className={`hdr-avatar hdr-avatar-${size}`} />
  ) : (
    <span className={`hdr-avatar hdr-avatar-${size} hdr-avatar-initials`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

// account pill (photo/initials + name + role) that opens a menu card
function UserMenu({ name, photo, role, links, onLogout }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="hdr-user" ref={box}>
      <button
        type="button"
        className={`hdr-user-chip${open ? " open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar name={name} photo={photo} size="sm" />
        <span className="hdr-user-text">
          <span className="hdr-user-name">{name}</span>
          <span className="hdr-user-role">{role}</span>
        </span>
        <i className="bi bi-chevron-down hdr-user-caret"></i>
      </button>
      {open && (
        <div className="hdr-menu" role="menu">
          <div className="hdr-menu-head">
            <Avatar name={name} photo={photo} size="md" />
            <div>
              <div className="hdr-menu-name">{name}</div>
              <div className="hdr-menu-role">{role}</div>
            </div>
          </div>
          <div className="hdr-menu-list">
            {links.map(([href, label, icon]) => (
              <Link key={href} href={href} role="menuitem" className="hdr-menu-item" onClick={() => setOpen(false)}>
                <i className={`bi ${icon}`}></i>
                <span>{label}</span>
              </Link>
            ))}
          </div>
          <button
            type="button"
            role="menuitem"
            className="hdr-menu-item hdr-menu-logout"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            <i className="bi bi-box-arrow-right"></i>
            <span>{t("header.logout")}</span>
          </button>
        </div>
      )}
    </div>
  );
}

// EN <-> عربي; the choice is saved in a cookie by StoreProvider
function LanguageSwitch() {
  const dispatch = useDispatch();
  const lang = useLang();
  const t = useT();
  return (
    <button
      type="button"
      className="lang-switch"
      title={t("lang.switchTitle")}
      onClick={() => dispatch(uiActions.setLang(lang === "ar" ? "en" : "ar"))}
    >
      {t("lang.switch")}
    </button>
  );
}

// light <-> dark; starts from the device setting, the choice is kept in a cookie
// that the script in app/layout.js reads before the first paint
function ThemeSwitch() {
  const t = useT();
  const hydrated = useHydrated();
  const [dark, setDark] = useState(null);
  if (!hydrated) return null;
  const saved = document.documentElement.dataset.theme;
  const isDark = dark ?? (saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  const toggle = () => {
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    document.cookie = `theme=${next}; path=/; max-age=31536000; samesite=lax`;
    setDark(!isDark);
  };
  const label = t(isDark ? "theme.toLight" : "theme.toDark");
  return (
    <button type="button" className="lang-switch theme-switch" title={label} aria-label={label} onClick={toggle}>
      <i className={isDark ? "bi bi-sun" : "bi bi-moon-stars"}></i>
    </button>
  );
}

// who is logged in; `known` is false until the saved login was read
function useLogin() {
  const { user, ready: userReady } = useSelector((state) => state.auth);
  const { student, ready: studentReady } = useSelector((state) => state.authstudent);
  const { parent, ready: parentReady } = useSelector((state) => state.authparent);
  const hydrated = useHydrated();
  return { user, student, parent, known: hydrated && userReady && studentReady && parentReady };
}

// one "Login" button for visitors; it opens a box to pick teacher / student / parent
// (inside the phone menu on small screens)
export function GuestLinks({ scroll }) {
  const t = useT();
  const { user, student, parent, known } = useLogin();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!known || user || student || parent) return null;

  const roles = [
    ["/login", t("messages.role.teacher"), "bi-person-workspace"],
    ["/studentlogin", t("messages.role.student"), "bi-mortarboard"],
    ["/parentlogin", t("messages.role.parent"), "bi-people"],
  ];

  return (
    <div className="hdr-login" ref={box}>
      <button
        type="button"
        className={scroll ? "header-right-link" : "dark2"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <i className="bi bi-box-arrow-in-right"></i>
        <span>{t("header.login")}</span>
        <i className={`bi bi-chevron-down hdr-user-caret${open ? " hdr-login-caret-open" : ""}`}></i>
      </button>
      {open && (
        <div className="hdr-menu hdr-login-menu" role="menu">
          <div className="hdr-login-title">{t("header.loginAs")}</div>
          <div className="hdr-menu-list">
            {roles.map(([href, label, icon]) => (
              <Link key={href} href={href} role="menuitem" className="hdr-menu-item" onClick={() => setOpen(false)}>
                <i className={`bi ${icon}`}></i>
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function HeaderRight({ scroll }) {
  const dispatch = useDispatch();
  const t = useT();
  const { user, student, parent, known } = useLogin();

  const logout = (action) => {
    dispatch(action());
    setTimeout(() => {
      window.location.href = "/";
    }, 2500);
  };

  // nothing until the saved login is known, so "Login" doesn't flash for logged in users
  if (!known) {
    return (
      <div className="header-right">
        <div className="hdr-tools">
          <ThemeSwitch />
          <LanguageSwitch />
        </div>
      </div>
    );
  }

  return (
    <div className="header-right">
      {user && (
        <UserMenu
          name={user.username}
          photo={user.profilePhoto?.url}
          role={t(`messages.role.${user.isAdmin ? "admin" : user.role === "assistant" ? "assistant" : "teacher"}`)}
          links={[
            ["/teacher-dashboard", t("dash.menu"), "bi-speedometer2"],
            ["/messages", t("messages.title"), "bi-chat-dots"],
            [`/profile/${user._id}`, t("header.profile"), "bi-person"],
            ["/timetable", t("schedule.menuTimetable"), "bi-table"],
            ["/calendar", t("schedule.menuCalendar"), "bi-calendar3"],
            ...(user.role !== "assistant"
              ? [
                  ["/create-course", t("header.newCourse"), "bi-collection-play"],
                  ["/create-post", t("header.newLecture"), "bi-plus-circle"],
                ]
              : []),
            ...(user.isAdmin ? [["/admin-dashboard", t("header.dashboard"), "bi-shield-lock"]] : []),
          ]}
          onLogout={() => logout(logoutUser)}
        />
      )}
      {student && (
        <UserMenu
          name={student.studentname}
          photo={student.profilePhoto?.url}
          role={t("messages.role.student")}
          links={[
            ["/dashboard", t("dash.menu"), "bi-speedometer2"],
            ["/messages", t("messages.title"), "bi-chat-dots"],
            [`/report-card/${student._id}`, t("report.menu"), "bi-award"],
            [`/studentprofile/${student._id}`, t("header.profile"), "bi-person"],
            ["/my-courses", t("header.myCourses"), "bi-collection-play"],
            ["/wallet", t("wallet.menu"), "bi-wallet2"],
            ["/invoices", t("fees.menu"), "bi-receipt"],
            ["/timetable", t("schedule.menuTimetable"), "bi-table"],
            ["/calendar", t("schedule.menuCalendar"), "bi-calendar3"],
            ["/my-attendance", t("schedule.menuAttendance"), "bi-check2-square"],
          ]}
          onLogout={() => logout(logoutStudent)}
        />
      )}
      {parent && (
        <UserMenu
          name={parent.parentname}
          role={t("messages.role.parent")}
          links={[
            ["/parent", t("parent.menu"), "bi-people"],
            ["/messages", t("messages.title"), "bi-chat-dots"],
            ["/notifications", t("notify.title"), "bi-bell"],
          ]}
          onLogout={() => logout(logoutParent)}
        />
      )}
      {/* icon actions grouped in one toolbar pill */}
      <div className="hdr-tools">
        <NotificationBell scroll={scroll} />
        <ThemeSwitch />
        <LanguageSwitch />
      </div>
    </div>
  );
}
