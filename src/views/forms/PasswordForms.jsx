"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import "./form.css";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import FormTitle from "./FormTitle";
import { forgotPassword, resetPassword } from "@/redux/apiCalls/authApicalls";
import { useT } from "@/i18n";

const loginPage = { teacher: "/login", student: "/studentlogin", parent: "/parentlogin" };
const kindOf = (value) => (value === "student" || value === "parent" ? value : "teacher");

// ?kind=teacher|student|parent comes from the login page's "forgot password" link
export function ForgotPassword() {
  const dispatch = useDispatch();
  const t = useT();
  const initialKind = kindOf(useSearchParams().get("kind"));
  const [kind, setKind] = useState(initialKind);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (email.trim() === "") return toast.error(t("auth.emailRequired"));
    setSending(true);
    setSent(await dispatch(forgotPassword(email.trim(), kind)));
    setSending(false);
  };

  return (
    <section className="form-container">
      <FormTitle>{t("password.forgotTitle")}</FormTitle>
      {sent ? (
        <div className="form" style={{ textAlign: "center", lineHeight: 1.8 }}>
          <p>{t("password.sentLine1")}</p>
          <p>{t("password.sentLine2")}</p>
        </div>
      ) : (
        <form onSubmit={formSubmitHandler} className="form">
          <div className="form-group">
            <label htmlFor="kind" className="form-label">
              {t("password.iAm")}
            </label>
            <select id="kind" className="form-input" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="teacher">{t("password.teacher")}</option>
              <option value="student">{t("password.student")}</option>
              <option value="parent">{t("password.parent")}</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              {t("common.email")}
            </label>
            <input
              type="email"
              className="form-input"
              id="email"
              placeholder={t("common.emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="form-btn" disabled={sending}>
            {sending ? t("password.sending") : t("password.sendLink")}
          </button>
        </form>
      )}
      <div className="form-footer" style={{ marginBottom: "180px" }}>
        {t("password.remembered")}
        <Link className="form-footer-link" href={loginPage[kind]}>
          {" "}
          {t("password.backToLogin")}
        </Link>
      </div>
    </section>
  );
}

// opened from the emailed link: /reset-password?token=...&kind=...
export function ResetPassword() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const kind = kindOf(searchParams.get("kind"));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (password.trim().length < 8) return toast.error(t("password.tooShort"));
    if (password !== confirm) return toast.error(t("password.notSame"));
    setSaving(true);
    const changed = await dispatch(resetPassword(token, kind, password));
    setSaving(false);
    if (changed) router.push(loginPage[kind]);
  };

  if (!token) {
    return (
      <section className="form-container">
        <FormTitle>{t("password.resetTitle")}</FormTitle>
        <div className="form" style={{ textAlign: "center" }}>
          <p>{t("password.openFromEmail")}</p>
        </div>
        <div className="form-footer" style={{ marginBottom: "180px" }}>
          <Link className="form-footer-link" href={`/forgot-password?kind=${kind}`}>
            {t("password.askNew")}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="form-container">
      <FormTitle>{t("password.chooseNew")}</FormTitle>
      <form onSubmit={formSubmitHandler} className="form">
        <div className="form-group">
          <label htmlFor="password" className="form-label">
            {t("password.new")}
          </label>
          <input
            type="password"
            className="form-input"
            id="password"
            placeholder={t("password.min8")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="confirm" className="form-label">
            {t("password.repeat")}
          </label>
          <input
            type="password"
            className="form-input"
            id="confirm"
            placeholder={t("password.typeAgain")}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        <button type="submit" className="form-btn" disabled={saving}>
          {saving ? t("password.saving") : t("password.save")}
        </button>
      </form>
      <div className="form-footer" style={{ marginBottom: "180px" }}>
        {t("password.expired")}
        <Link className="form-footer-link" href={`/forgot-password?kind=${kind}`}>
          {" "}
          {t("password.askNewOne")}
        </Link>
      </div>
    </section>
  );
}
