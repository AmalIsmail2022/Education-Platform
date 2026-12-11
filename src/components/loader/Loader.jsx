import "./loader.css";

// Al-Manhaj loader: the logo's glass book tile with a gradient ring running round
// it and three dots underneath. No hooks, so it also works outside the Redux
// store (the first-load fallback in app/layout.js); callers pass the text.
//   <Loader />                       inline, in a box or a list
//   <Loader page label={t(...)} />   fills the page under the header
//   size: the tile's side in px
export default function Loader({ page = false, size, label }) {
  const side = size ?? (page ? 96 : 56);
  return (
    <div className={`loader${page ? " loader-page" : ""}`} role="status" aria-live="polite" style={{ "--loader-size": `${side}px` }}>
      <div className="loader-tile">
        <span className="loader-ring" aria-hidden="true"></span>
        {/* eslint-disable-next-line @next/next/no-img-element -- small fixed image */}
        <img src="/images/logo-book.webp" alt="" width={side} height={side} />
      </div>
      <div className="loader-dots" aria-hidden="true">
        <span></span>
        <span></span>
        <span></span>
      </div>
      {label ? <p className="loader-label">{label}</p> : <span className="loader-sr">Loading…</span>}
    </div>
  );
}
