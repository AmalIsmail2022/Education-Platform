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
import { registerStudent } from "@/redux/apiCalls/studentApicalls";
import { fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { serverText, usePick, useT } from "@/i18n";

// what the student gets, shown on the brand side: [icon, key]
const POINTS = [
  ["bi-play-btn", "auth.pRegister1"],
  ["bi-check2-square", "auth.pRegister2"],
  ["bi-patch-check", "auth.pRegister3"],
];

// student sign-up, same split card as the login screens (auth.css)
export default function StudentRegister() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const pick = usePick();
  const { registerMessage } = useSelector((state) => state.authstudent);
  const { categories } = useSelector((state) => state.category);

  const [studentname, setStudentname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [category1, setCategory1] = useState("");
  const [category2, setCategory2] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (studentname.trim() === "") return toast.error(t("auth.studentnameRequired"));
    if (email.trim() === "") return toast.error(t("auth.emailRequired"));
    if (password.trim() === "") return toast.error(t("auth.passwordRequired"));
    if (!/^01[0125][0-9]{8}$/.test(phone.trim())) return toast.error(t("auth.phoneInvalid"));
    if (category1.trim() === "") return toast.error(t("auth.subject1Required"));
    if (category2.trim() === "") return toast.error(t("auth.subject2Required"));
    setBusy(true);
    try {
      await dispatch(
        registerStudent({ studentname, email, password, phone: phone.trim(), category1, category2 })
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!registerMessage) return;
    swal({ title: serverText(registerMessage), icon: "success" }).then((isOk) => {
      if (isOk) router.push("/studentlogin");
    });
  }, [registerMessage, router]);

  // the value stays the English subject title (what the server links to),
  // the visitor sees the name in their language
  const subjectSelect = (id, label, value, setValue, icon) => (
    <div>
      <label htmlFor={id} className="auth-label">
        {label}
      </label>
      <div className="auth-field">
        <i className={`bi ${icon}`}></i>
        <select id={id} required value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="" disabled>
            {t("auth.selectYour", { label })}
          </option>
          {categories?.map((category) => (
            <option key={category._id} value={category.title}>
              {pick(category, "title")}
            </option>
          ))}
        </select>
        <i className="bi bi-chevron-down auth-caret"></i>
      </div>
    </div>
  );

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
          <h2>{t("auth.side.studentRegister")}</h2>
          <p>{t("auth.sideText.studentRegister")}</p>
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
          <h1 className="auth-title">{t("auth.registerStudentTitle")}</h1>
          <p className="auth-subtitle">{t("auth.registerSubtitle")}</p>

          <form onSubmit={formSubmitHandler} className="auth-form" noValidate>
            <label htmlFor="studentname" className="auth-label">
              {t("auth.studentname")}
            </label>
            <div className="auth-field">
              <i className="bi bi-person"></i>
              <input
                type="text"
                id="studentname"
                autoComplete="name"
                placeholder={t("auth.studentnamePlaceholder")}
                value={studentname}
                onChange={(e) => setStudentname(e.target.value)}
              />
            </div>

            <div className="auth-row">
              <div>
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
              </div>
              <div>
                <label htmlFor="phone" className="auth-label">
                  {t("auth.phone")}
                </label>
                <div className="auth-field">
                  <i className="bi bi-phone"></i>
                  <input
                    type="tel"
                    inputMode="numeric"
                    id="phone"
                    autoComplete="tel"
                    dir="ltr"
                    placeholder="01012345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>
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

            <div className="auth-group-title">
              <i className="bi bi-journal-bookmark"></i> {t("auth.yourSubjects")}
            </div>
            <div className="auth-row">
              {subjectSelect("category1", t("auth.subject1"), category1, setCategory1, "bi-1-circle")}
              {subjectSelect("category2", t("auth.subject2"), category2, setCategory2, "bi-2-circle")}
            </div>

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? <span className="auth-spinner" aria-hidden="true"></span> : null}
              {t("common.register")}
              {!busy && <i className="bi bi-arrow-right"></i>}
            </button>
          </form>

          <p className="auth-footer">
            {t("auth.haveAccount")}{" "}
            <Link className="auth-link" href="/studentlogin">
              {t("common.login")}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
