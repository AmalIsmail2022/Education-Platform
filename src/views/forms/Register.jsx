"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./form.css";
import "./auth.css";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import swal from "@/utils/swal";
import Logo from "@/components/logo/Logo";
import { registerUser } from "@/redux/apiCalls/authApicalls";
import { serverText, useT } from "@/i18n";

// what a teacher account gives (brand side of the card)
const POINTS = [
  ["bi-camera-video", "auth.pTeacher1"],
  ["bi-journal-check", "auth.pTeacher2"],
  ["bi-calendar-check", "auth.pTeacher3"],
];

// /register: a teacher asks for an account (the login split card from auth.css)
export default function Register() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const { registerMessage } = useSelector((state) => state.auth);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (username.trim() === "") return toast.error(t("auth.usernameRequired"));
    if (email.trim() === "") return toast.error(t("auth.emailRequired"));
    if (password.trim() === "") return toast.error(t("auth.passwordRequired"));
    setBusy(true);
    try {
      await dispatch(registerUser({ username, email, password }));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!registerMessage) return;
    swal({ title: serverText(registerMessage), icon: "success" }).then((isOk) => {
      if (isOk) router.push("/login");
    });
  }, [registerMessage, router]);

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
          <h2>{t("auth.side.teacherRegister")}</h2>
          <p>{t("auth.sideText.teacherRegister")}</p>
          <ul>
            {POINTS.map(([icon, key]) => (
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
          <h1 className="auth-title">{t("auth.registerTeacherTitle")}</h1>
          <p className="auth-subtitle">{t("auth.registerTeacherSubtitle")}</p>

          <form onSubmit={formSubmitHandler} className="auth-form" noValidate>
            <label htmlFor="username" className="auth-label">
              {t("auth.username")}
            </label>
            <div className="auth-field">
              <i className="bi bi-person"></i>
              <input
                type="text"
                id="username"
                autoComplete="name"
                placeholder={t("auth.usernamePlaceholder")}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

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

            <label htmlFor="password" className="auth-label">
              {t("common.password")}
            </label>
            <div className="auth-field">
              <i className="bi bi-lock"></i>
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                autoComplete="new-password"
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
              {t("common.register")}
              {!busy && <i className="bi bi-arrow-right"></i>}
            </button>
          </form>

          <p className="auth-footer">
            {t("auth.haveAccount")}{" "}
            <Link className="auth-link" href="/login">
              {t("common.login")}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
