"use client";
import Link from "next/link";
import "./ui-page.css";
import "./ui-boxes.css";
import "./ui-form.css";

// The top of an inner page in the home page's look: dotted background with
// soft glows, a small pill (eyebrow), a big title, a line of text, and on the
// side facts/buttons (children). Never printed.
//   <PageTop eyebrow="Messages" icon="bi-chat-dots" title={…} text="…" back={{ href, label }}>
//     <Fact … /> <Link className="ui-btn ui-btn-primary">…</Link>
//   </PageTop>
export function PageTop({ eyebrow, icon = "bi-stars", title, text, back, children }) {
  return (
    <header className="ui-hero no-print">
      <div className="ui-glow ui-glow-1" aria-hidden="true"></div>
      <div className="ui-glow ui-glow-2" aria-hidden="true"></div>
      <div className="ui-hero-inner">
        <div className="ui-hero-copy">
          {back && (
            <Link href={back.href} className="ui-back">
              <i className="bi bi-arrow-left-short ui-flip-rtl"></i> {back.label}
            </Link>
          )}
          {eyebrow && (
            <span className="ui-pill">
              <i className={`bi ${icon}`}></i> {eyebrow}
            </span>
          )}
          <h1>{title}</h1>
          {text && <p>{text}</p>}
        </div>
        {children && <div className="ui-hero-side">{children}</div>}
      </div>
    </header>
  );
}

// a small glass card in the hero: icon, value, label
// with `href` the card is a link, with `onClick` a button (both get an arrow/icon and a hover lift)
export function Fact({ icon, value, label, href, onClick, actionIcon = "bi-arrow-right" }) {
  const body = (
    <>
      <span className="ui-fact-icon">
        <i className={`bi ${icon}`}></i>
      </span>
      <span>
        <b>{value}</b>
        <small>{label}</small>
      </span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="ui-fact ui-fact-link" onClick={onClick}>
        {body}
        <i className={`bi ${actionIcon} ui-fact-go`} aria-hidden="true"></i>
      </button>
    );
  }
  if (!href) return <div className="ui-fact">{body}</div>;
  return (
    <Link href={href} className="ui-fact ui-fact-link">
      {body}
      <i className={`bi ${actionIcon} ui-fact-go`} aria-hidden="true"></i>
    </Link>
  );
}

// a percentage as a small ring (or a dash when there is no number yet)
export function Ring({ value, tone }) {
  return (
    <span className={`ui-ring tone-${tone}`} style={{ "--p": value ?? 0 }} aria-hidden="true">
      <span className="ltr">{value ?? "—"}</span>
    </span>
  );
}

// a coloured number tile; tone = violet | pink | amber | green | red | blue
export function Stat({ icon, tone = "violet", value, label, ring, ringValue }) {
  return (
    <div className={`ui-stat tone-${tone}`}>
      {ring ? (
        <Ring value={ringValue} tone={tone} />
      ) : (
        <span className="ui-stat-icon">
          <i className={`bi ${icon}`}></i>
        </span>
      )}
      <span className="ui-stat-text">
        <b className="ltr">{value}</b>
        <small>{label}</small>
      </span>
    </div>
  );
}

// a card with a gradient icon chip and a title; `list` wraps the children in a <ul>
export function Panel({ id, icon, title, count, empty, emptyIcon = "bi-check2-circle", list = true, action, className = "", children }) {
  return (
    <section id={id} className={`ui-panel ${className}`}>
      <h3>
        <span className="ui-chip">
          <i className={`bi ${icon}`}></i>
        </span>
        {title}
        {count > 0 && <span className="ui-count">{count}</span>}
        {action && <span className="ui-panel-action">{action}</span>}
      </h3>
      {empty ? (
        <p className="ui-empty">
          <i className={`bi ${emptyIcon}`}></i> {empty}
        </p>
      ) : list ? (
        <ul className="ui-list">{children}</ul>
      ) : (
        children
      )}
    </section>
  );
}

/* ---------- forms (teacher pages: new course, new lecture, quiz editor …) ---------- */

// a titled group of fields: gradient chip + title, then a two-column grid
export function FormGroup({ icon, title, text, children }) {
  return (
    <fieldset className="ui-fgroup">
      <legend>
        <span className="ui-chip">
          <i className={`bi ${icon}`}></i>
        </span>
        <span>
          {title}
          {text && <small>{text}</small>}
        </span>
      </legend>
      <div className="ui-fields">{children}</div>
    </fieldset>
  );
}

// a label above its input, an optional hint below; `full` spans both columns
export function Field({ label, hint, full, as: Tag = "label", children }) {
  return (
    <Tag className={`ui-field ${full ? "ui-field-full" : ""}`}>
      {label && <span className="ui-label">{label}</span>}
      {children}
      {hint && <small className="ui-hint">{hint}</small>}
    </Tag>
  );
}

// an on/off switch as a card: title + hint
export function Check({ checked, onChange, label, hint, disabled, full }) {
  return (
    <label className={`ui-check ${checked ? "on" : ""} ${full ? "ui-field-full" : ""}`}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} />
      <span className="ui-switch" aria-hidden="true"></span>
      <span className="ui-check-text">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

// a dashed drop area that opens the file picker and shows the chosen file
export function FileDrop({ accept, file, onChange, label, hint, icon = "bi-cloud-arrow-up", full = true }) {
  return (
    <label className={`ui-file ${file ? "on" : ""} ${full ? "ui-field-full" : ""}`}>
      <input type="file" accept={accept} onChange={(e) => onChange(e.target.files[0] ?? null)} />
      <span className="ui-file-icon">
        <i className={`bi ${file ? "bi-file-earmark-check" : icon}`}></i>
      </span>
      <span className="ui-check-text">
        <b>{file ? file.name : label}</b>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}
