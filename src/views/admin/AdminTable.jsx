"use client";
import { useEffect } from "react";
import Link from "next/link";
import "./admin-table.css";
import "./admin-theme.css";
import AdminSidebar from "./AdminSidebar";
import PageHero from "@/components/page-hero/PageHero";
import { useT } from "@/i18n";

// the teal band at the top of every admin page: title + Home › Dashboard › page
export function AdminHero({ title }) {
  const t = useT();
  const dashboard = t("admin.nav.dashboard");
  const crumbs = [{ href: "/admin-dashboard", label: dashboard }];
  if (title !== t("admin.dashboard")) crumbs.push({ href: "#", label: title });
  return <PageHero title={title} crumbs={crumbs} />;
}

// layout shared by every admin table page; titles, headers and labels are i18n keys.
// `before` goes above the table (e.g. an add form), `empty` shows when there are no rows.
export default function AdminTable({ pageTitle, tableTitle, headers, children, before, empty }) {
  const t = useT();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <AdminHero title={t(pageTitle)} />
      <section className="table-container admin-area">
        <AdminSidebar />
        <div className="table-wrapper">
          {before}
          <h1 className="table-title">{t(tableTitle)}</h1>
          <div className="admin-table-scroll">
          <table className="table">
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{t(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>{children}</tbody>
          </table>
          </div>
          {empty && <p className="admin-empty">{t(empty)}</p>}
        </div>
      </section>
    </>
  );
}

// the same page frame without a table (pages made of cards and forms)
export function AdminShell({ pageTitle, children }) {
  const t = useT();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <AdminHero title={t(pageTitle)} />
      <section className="table-container admin-area">
        <AdminSidebar />
        <div className="table-wrapper">{children}</div>
      </section>
    </>
  );
}

export function PersonCell({ photo, name }) {
  return (
    <td>
      <div className="table-image">
        <img src={photo} className="table-user-image" alt="" />
        <span className="table-username">{name}</span>
      </div>
    </td>
  );
}

export function ViewCell({ href, label }) {
  const t = useT();
  return (
    <td>
      <div>
        <button className="post-item-link">
          <Link href={href}>{t(label)}</Link>
        </button>
      </div>
    </td>
  );
}

export function DeleteCell({ label, onClick, grouped = false }) {
  const t = useT();
  return (
    <td>
      <div className={grouped ? "table-button-group" : ""}>
        <button className={grouped ? "admin-btn-soft-danger" : "post-item-link1"} onClick={onClick}>
          {t(label)}
        </button>
      </div>
    </td>
  );
}
