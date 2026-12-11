"use client";
import "./footer.css";
import Link from "next/link";
import Logo from "@/components/logo/Logo";
import { useT } from "@/i18n";

// [title key, [[href, label key, icon], ...]]
const columns = [
  [
    "footer.platform",
    [
      ["/courses", "footer.courses", "bi-collection-play"],
      ["/contactus", "footer.apply", "bi-pencil"],
      ["/register", "footer.joinTeacher", "bi-person-workspace"],
    ],
  ],
  [
    "footer.accounts",
    [
      ["/studentlogin", "header.studentLogin", "bi-mortarboard"],
      ["/login", "header.teacherLogin", "bi-person-video3"],
      ["/parentlogin", "header.parentLogin", "bi-people"],
      ["/forgot-password", "footer.forgot", "bi-key"],
    ],
  ],
];

export default function Footer() {
  const t = useT();
  return (
    <footer className="footer">
      <div className="footer-glow" aria-hidden="true"></div>
      <div className="footer-inner">
        <div className="footer-brand">
          <Link href="/" className="footer-logo" aria-label={t("brand.name")}>
            <Logo size={46} />
          </Link>
          <p className="footer-about">{t("footer.about")}</p>
          <ul className="footer-points">
            <li>
              <i className="bi bi-shield-check"></i> {t("footer.point1")}
            </li>
            <li>
              <i className="bi bi-graph-up-arrow"></i> {t("footer.point2")}
            </li>
            <li>
              <i className="bi bi-phone"></i> {t("footer.point3")}
            </li>
          </ul>
        </div>

        {columns.map(([title, links]) => (
          <nav className="footer-col" key={title} aria-label={t(title)}>
            <h3>{t(title)}</h3>
            <ul>
              {links.map(([href, label, icon]) => (
                <li key={href}>
                  <Link href={href}>
                    <i className={`bi ${icon}`}></i> {t(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="footer-col footer-cta">
          <h3>{t("footer.ctaTitle")}</h3>
          <p>{t("footer.ctaText")}</p>
          <Link href="/contactus" className="footer-btn">
            {t("home.registerNow")} <i className="bi bi-arrow-right"></i>
          </Link>
        </div>
      </div>

      <div className="footer-bottom">
        <span>{t("footer.rights")}</span>
        <span className="footer-made">{t("footer.made")}</span>
      </div>
    </footer>
  );
}
