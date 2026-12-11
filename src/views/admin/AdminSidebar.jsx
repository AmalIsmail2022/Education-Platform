"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "./admindashboard.css";
import "./admin-theme.css";
import { useT } from "@/i18n";

const links = [
  ["/admin-dashboard/reports", "bi bi-bar-chart-line", "admin.nav.reports"],
  ["/admin-dashboard/users-table", "bi bi-person-video", "admin.nav.teachers"],
  ["/admin-dashboard/students-table", "bi bi-person-vcard-fill", "admin.nav.students"],
  ["/admin-dashboard/parents", "bi bi-people", "admin.nav.parents"],
  ["/admin-dashboard/applications", "bi bi-envelope-paper", "admin.nav.applications"],
  ["/admin-dashboard/terms", "bi bi-calendar3", "admin.nav.terms"],
  ["/admin-dashboard/classes", "bi bi-people-fill", "admin.nav.classes"],
  ["/admin-dashboard/courses-table", "bi bi-collection-play", "admin.nav.courses"],
  ["/admin-dashboard/payments", "bi bi-cash-coin", "admin.nav.payments"],
  ["/admin-dashboard/codes", "bi bi-upc-scan", "admin.nav.codes"],
  ["/admin-dashboard/fees", "bi bi-journal-text", "admin.nav.fees"],
  ["/admin-dashboard/invoices", "bi bi-receipt", "admin.nav.invoices"],
  ["/admin-dashboard/posts-table", "bi bi-fast-forward-btn", "admin.nav.lessons"],
  ["/admin-dashboard/students-posts-table", "bi bi-file-post-fill", "admin.nav.answers"],
  ["/admin-dashboard/categories-table", "bi bi-card-list", "admin.nav.subjects"],
  ["/admin-dashboard/comments-table", "bi bi-chat-left-text-fill", "admin.nav.teacherComments"],
  ["/admin-dashboard/students-comments-table", "bi bi-chat-left-text", "admin.nav.studentComments"],
];

export default function AdminSidebar() {
  const t = useT();
  const pathname = usePathname();
  // the open page, and its parent for detail pages (/classes/123 -> Classes)
  const isOn = (href) => pathname === href || pathname.startsWith(href + "/");
  return (
    <div className="admin-sidebar">
      <Link
        href="/admin-dashboard"
        className={`admin-sidebar-title${pathname === "/admin-dashboard" ? " is-active" : ""}`}
        aria-current={pathname === "/admin-dashboard" ? "page" : undefined}
      >
        <i className="bi bi-columns"></i> {t("admin.nav.dashboard")}
      </Link>
      <ul className="admin-dashboard-list">
        {links.map(([href, icon, label]) => (
          <Link
            key={href}
            href={href}
            className={`admin-sidebar-link${isOn(href) ? " is-active" : ""}`}
            aria-current={isOn(href) ? "page" : undefined}
          >
            <i className={icon}></i> {t(label)}
          </Link>
        ))}
      </ul>
    </div>
  );
}
