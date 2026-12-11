"use client";
import { useState } from "react";
import Link from "next/link";
import "./form.css";
import "./auth.css";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import Logo from "@/components/logo/Logo";
import { loginUser } from "@/redux/apiCalls/authApicalls";
import { loginStudent } from "@/redux/apiCalls/studentApicalls";
import { loginParent } from "@/redux/apiCalls/parentApicalls";
import { useT } from "@/i18n";

const loginActions = { teacher: loginUser, student: loginStudent, parent: loginParent };

// the three login pages, in the order of the tabs: [kind, page, label key, icon]
const ROLES = [
  ["student", "/studentlogin", "auth.roleStudent", "bi-mortarboard"],
  ["teacher", "/login", "auth.roleTeacher", "bi-person-video3"],
  ["parent", "/parentlogin", "auth.roleParent", "bi-people"],
];

// what each role finds inside, shown on the brand side: [icon, key]
const POINTS = {
  student: [
    ["bi-play-btn", "auth.pStudent1"],
    ["bi-patch-check", "auth.pStudent2"],
    ["bi-graph-up-arrow", "auth.pStudent3"],
  ],
  teacher: [
    ["bi-collection-play", "auth.pTeacher1"],
    ["bi-check2-square", "auth.pTeacher2"],
    ["bi-calendar-week", "auth.pTeacher3"],
  ],
  parent: [
    ["bi-clipboard-data", "auth.pParent1"],
    ["bi-calendar-check", "auth.pParent2"],
    ["bi-chat-dots", "auth.pParent3"],
  ],
};

// teacher, student and parent login share this screen; `kind` picks the API.
// On success the page's Guard sends the now logged-in visitor home.
export default function LoginForm({ kind }) {
  const loginAction = loginActions[kind];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const dispatch = useDispatch();
  const t = useT();

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (email.trim() === "") return toast.error(t("auth.emailRequired"));
    if (password.trim() === "") return toast.error(t("auth.passwordRequired"));
    setBusy(true);
    try {
      await dispatch(loginAction({ email, password }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-glow auth-glow-1" aria-hidden="true"></div>
      <div className="auth-glow auth-glow-2" aria-hidden="true"></div>

      <div className="auth-card">
        {/* brand side */}
        <aside className="auth-side">
          <Link href="/" className="auth-logo" aria-label={t("brand.name")}>
            <Logo size={44} />
          </Link>
          <h2>{t(`auth.side.${kind}`)}</h2>
          <p>{t(`auth.sideText.${kind}`)}</p>
          <ul>
            {POINTS[kind].map(([icon, key]) => (
              <li key={key}>
                <span>
                  <i className={`bi ${icon}`}></i>
                </span>
                {t(key)}
              </li>
            ))}
          </ul>
        </aside>

        {/* form side */}
        <div className="auth-main">
          <nav className="auth-roles" aria-label={t("auth.chooseRole")}>
            {ROLES.map(([role, href, label, icon]) => (
              <Link key={role} href={href} className={role === kind ? "active" : ""} aria-current={role === kind ? "page" : undefined}>
                <i className={`bi ${icon}`}></i> {t(label)}
              </Link>
            ))}
          </nav>

          <h1 className="auth-title">{t("auth.welcomeBack")}</h1>
          <p className="auth-subtitle">{t(`auth.subtitle.${kind}`)}</p>

          <form onSubmit={formSubmitHandler} className="auth-form" noValidate>
            <label htmlFor="email" className="auth-label">
              {t("common.email")}
            </label>
            <div className="auth-field">
              <i className="bi bi-envelope"></i>
              <input
                type="email"
                id="email"
                autoComplete="email"
                placeholder={t("common.emailPlaceholder")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="auth-label-row">
              <label htmlFor="password" className="auth-label">
                {t("common.password")}
              </label>
              <Link className="auth-link" href={`/forgot-password?kind=${kind}`}>
                {t("auth.forgotLink")}
              </Link>
            </div>
            <div className="auth-field">
              <i className="bi bi-lock"></i>
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                autoComplete="current-password"
                placeholder={t("common.passwordPlaceholder")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="auth-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
                title={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
              >
                <i className={showPassword ? "bi bi-eye-slash" : "bi bi-eye"}></i>
              </button>
            </div>

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? <span className="auth-spinner" aria-hidden="true"></span> : null}
              {t("common.login")}
              {!busy && <i className="bi bi-arrow-right"></i>}
            </button>
          </form>

          <p className="auth-footer">
            {kind === "teacher" && (
              <>
                {t("auth.newTeacher")}{" "}
                <Link className="auth-link" href="/register">
                  {t("auth.createTeacher")}
                </Link>
              </>
            )}
            {kind === "student" && (
              <>
                {t("auth.newStudent")}{" "}
                <Link className="auth-link" href="/studentregister">
                  {t("auth.applyNow")}
                </Link>
              </>
            )}
            {kind === "parent" && t("auth.parentNote")}
          </p>
        </div>
      </div>
    </section>
  );
}
