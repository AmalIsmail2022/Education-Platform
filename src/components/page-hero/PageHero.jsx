"use client";
import "./page-hero.css";
import Breadcrumb from "@/components/breadcrumb/Breadcrumb";

// The band under the site header on inner pages: brand gradient, page title,
// a short line of text and the breadcrumb (Home › ... › this page).
//   <PageHero title="Courses" text="..." crumbs={[{ href, label }]} />
export default function PageHero({ title, text, crumbs = [] }) {
  return (
    <header className="page-hero">
      <div className="page-hero-glow page-hero-glow-1" aria-hidden="true"></div>
      <div className="page-hero-glow page-hero-glow-2" aria-hidden="true"></div>
      <div className="page-hero-inner">
        <h1>{title}</h1>
        {text && <p>{text}</p>}
        <Breadcrumb items={crumbs} variant="glass" />
      </div>
    </header>
  );
}
