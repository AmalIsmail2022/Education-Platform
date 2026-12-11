"use client";
import { useEffect, useRef, useState } from "react";
import "./contactus.css";
import { motion } from "motion/react";
import { toast } from "react-toastify";
import LottieAnimation from "@/components/LottieAnimation";
import contactus from "./animation/contactus.json";
import { useT } from "@/i18n";
import { getApplicationOptions, sendApplication } from "@/redux/apiCalls/applicationApicalls";

// The admission form: saved as an application the admin reviews in the dashboard
// (/admin-dashboard/applications), who then accepts (student account) or rejects it.
const textFields = [
  // [API field, label key, input type, required]
  ["firstName", "contact.first_name", "text", true],
  ["middleName", "contact.middle_name", "text", false],
  ["lastName", "contact.last_name", "text", true],
  ["city", "contact.city", "text", false],
  ["address", "contact.address", "text", false],
  ["phone", "contact.mobile", "tel", true],
  ["email", "contact.email", "email", true],
];

const rowStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: "24px",
};

export default function ContactUs() {
  const form = useRef(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [options, setOptions] = useState({ subjects: [], classes: [] });
  const t = useT();

  useEffect(() => {
    window.scrollTo(0, 0);
    getApplicationOptions().then(setOptions);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(form.current));
    if (!/^01[0125][0-9]{8}$/.test(values.phone.trim())) return toast.error(t("contact.phoneInvalid"));
    const subjects = [...new Set([values.subject1, values.subject2, values.subject3].filter(Boolean))];
    const application = {
      ...Object.fromEntries(textFields.map(([name]) => [name, values[name].trim()])),
      subjects,
      wantedClass: values.wantedClass || null,
      message: values.message.trim(),
      website: values.website,
    };
    setSending(true);
    const ok = await sendApplication(application);
    setSending(false);
    if (ok) {
      form.current.reset();
      setSent(true);
      window.scrollTo(0, 0);
    }
  };

  return (
    <section className="contactus contact">
      <div style={{ marginTop: "100px" }}>
        <div style={{ display: "flex", justifyContent: "center", paddingBottom: "40px" }}>
          <div className="title-wrapper1">
            <h1 className="form-title1">{t("contact.title")}</h1>
          </div>
        </div>
        <div className=" formpapa">
          <motion.div
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 2, delay: 0.5 }}
          >
            <div className="formanimation">
              <LottieAnimation className="contactemail" style={{ height: 250 }} animationData={contactus} />
            </div>
          </motion.div>
          <div className="subtitle-form">
            <p className="subtitle" style={{ fontSize: "22px", marginBottom: "60px" }}>
              {t("contact.formTitle")}
            </p>
          </div>
          {sent ? (
            <div className="application-sent">
              <i className="bi bi-envelope-check"></i>
              <h2>{t("contact.sentTitle")}</h2>
              <p>{t("contact.sentText")}</p>
              <button type="button" onClick={() => setSent(false)}>
                {t("contact.another")}
              </button>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, x: -200 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 2, delay: 0.5 }}
            >
              <form ref={form} onSubmit={submit} className=" emil-det-tex">
                {textFields.map(([name, label, type, required]) => (
                  <div key={name} style={rowStyle} className="flex emailpapa">
                    <label htmlFor={name} style={{ width: "12%" }}>
                      {t(label)}
                      {required ? " *" : ""}:{" "}
                    </label>
                    <input
                      className={`emailinput ${type === "tel" || type === "email" ? "ltr" : ""}`}
                      autoComplete="off"
                      required={required}
                      maxLength={name === "address" ? 200 : name === "city" ? 60 : 30}
                      type={type}
                      name={name}
                      id={name}
                      placeholder={type === "tel" ? "01012345678" : undefined}
                    />
                  </div>
                ))}
                {["subject1", "subject2", "subject3"].map((name) => (
                  <div key={name} style={rowStyle} className="flex emailpapa">
                    <label htmlFor={name} style={{ width: "12%" }}>
                      {t(`contact.${name}`)}:{" "}
                    </label>
                    <select className="emailinput" name={name} id={name} defaultValue="">
                      <option value="">—</option>
                      {options.subjects.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
                {options.classes.length > 0 && (
                  <div style={rowStyle} className="flex emailpapa">
                    <label htmlFor="wantedClass" style={{ width: "12%" }}>
                      {t("contact.class")}:{" "}
                    </label>
                    <select className="emailinput" name="wantedClass" id="wantedClass" defaultValue="">
                      <option value="">{t("contact.anyClass")}</option>
                      {options.classes.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {/* honeypot: hidden from people, bots fill it in and their application is dropped */}
                <div className="application-hp" aria-hidden="true">
                  <label htmlFor="website">Website</label>
                  <input type="text" name="website" id="website" tabIndex={-1} autoComplete="off" />
                </div>
                <div style={rowStyle} className="flex textareapapa">
                  <label style={{ width: "12%" }} htmlFor="textarea">
                    {t("contact.questions")}{" "}
                  </label>
                  <textarea className="textarea" name="message" id="textarea" maxLength={2000}></textarea>
                </div>
                <button type="submit" disabled={sending} className="submit">
                  {sending ? t("contact.sending") : t("contact.send")}
                </button>
              </form>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
