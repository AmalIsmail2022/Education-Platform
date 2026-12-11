import { useId } from "react";
import "./logo.css";
import { MARK, GRADIENT, STAR_COLOR, STAR_EDGE, BOOK_EDGE } from "@/lib/brand";

// The square mark alone (open book + star on the gradient), for small spots
export function LogoMark({ size = 36, className = "" }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`logo-mark ${className}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={GRADIENT[0]} />
          <stop offset="0.55" stopColor={GRADIENT[1]} />
          <stop offset="1" stopColor={GRADIENT[2]} />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#g${id})`} />
      <BookArt />
    </svg>
  );
}

// the white book (outlined) and the gold star (viewBox 0 0 48 48)
function BookArt() {
  return (
    <>
      <path d={MARK.leftPage} fill="#fff" stroke={BOOK_EDGE} strokeWidth="1.2" strokeLinejoin="round" />
      <path d={MARK.rightPage} fill="#fff" stroke={BOOK_EDGE} strokeWidth="1.2" strokeLinejoin="round" />
      <path d={MARK.star} fill={STAR_COLOR} stroke={STAR_EDGE} strokeWidth="0.8" strokeLinejoin="round" />
    </>
  );
}

// Al-Manhaj logo: the user's artwork (public/images/logo.webp, 565x240): the white
// word «المنهج» and the glass book icon on the brand gradient, rounded corners.
// Same image in the Arabic and the English site. `size` is its height in px.
const RATIO = 565 / 240;

export default function Logo({ size = 36, className = "" }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small fixed image, no optimizer needed
    <img
      src="/images/logo.webp"
      alt="المنهج"
      width={Math.round(size * RATIO)}
      height={size}
      className={`logo ${className}`}
      style={{ "--logo-size": `${size}px` }}
      decoding="async"
    />
  );
}
