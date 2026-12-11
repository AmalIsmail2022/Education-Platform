"use client";
import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "./quiz.css";
import { useLang, useT } from "@/i18n";
import { fetchCertificate } from "@/redux/apiCalls/quizApicalls";

// The certificate, made to be printed or saved as PDF from the browser (Ctrl+P).
// The page is public: whoever has the number can check it is real.
export default function CertificatePage() {
  const t = useT();
  const lang = useLang();
  const dispatch = useDispatch();
  const { number } = useParams();
  const cert = useSelector((state) => state.quiz.certificate);
  useEffect(() => {
    dispatch(fetchCertificate(number));
  }, [dispatch, number]);
  // the address printed under the number, to check the certificate (the certificate
  // only renders after it loads in the browser, so window is there)
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/certificates/${number}`;

  const issued = cert?.issuedAt
    ? new Date(cert.issuedAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { year: "numeric", month: "long", day: "numeric" })
    : "";
  if (!cert || (cert.number !== number && !cert.notFound)) return <section className="certificate-page" />;
  if (cert.notFound) {
    return (
      <section className="certificate-page">
        <div className="lecture-refused">
          <i className="bi bi-shield-x"></i>
          <h2>{t("cert.notFound")}</h2>
          <p className="ltr">{number}</p>
        </div>
      </section>
    );
  }
  return (
    <section className="certificate-page">
      <div className="certificate-tools">
        <span className="course-badge green">
          <i className="bi bi-patch-check-fill"></i> {t("cert.verified")}
        </span>
        <button className="courses-button" onClick={() => window.print()}>
          <i className="bi bi-printer"></i> {t("cert.print")}
        </button>
      </div>
      <article className="certificate">
        <div className="certificate-inner">
          <p className="certificate-brand">{t("cert.academy")}</p>
          <h1>{t("cert.heading")}</h1>
          <p>{t("cert.certifies")}</p>
          <p className="certificate-name">{cert.studentName}</p>
          <p>{t("cert.completed")}</p>
          <p className="certificate-course">{cert.courseTitle}</p>
          <div className="certificate-foot">
            <div>
              <b>{cert.teacherName}</b>
              <span>{t("cert.teacher")}</span>
            </div>
            <i className="bi bi-award-fill certificate-seal"></i>
            <div>
              <b>{issued}</b>
              <span>{t("cert.date")}</span>
            </div>
          </div>
          <p className="certificate-number">
            {t("cert.number")}: <span className="ltr">{cert.number}</span>
            <br />
            <small className="ltr">{link}</small>
          </p>
        </div>
      </article>
    </section>
  );
}
