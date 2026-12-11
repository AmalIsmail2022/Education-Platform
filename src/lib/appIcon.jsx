import { MARK, GRADIENT, STAR_COLOR, STAR_EDGE, BOOK_EDGE } from "@/lib/brand";

// The app icon (home screen, browser tab, splash screen): the logo's mark,
// an open book with a rising star on the brand gradient, drawn with next/og.
// `inset` (0..1) is the share of the side left empty around the book; maskable
// icons need about 20% so Android's round/squircle crop never cuts it.
export function iconElement(size, inset = 0.12) {
  const art = Math.round(size * (1 - inset * 2));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(135deg, ${GRADIENT[0]} 0%, ${GRADIENT[1]} 55%, ${GRADIENT[2]} 100%)`,
      }}
    >
      {/* the mark's drawing without its own square (viewBox trimmed to the art) */}
      <svg width={art} height={art} viewBox="4 2 40 40">
        <path d={MARK.leftPage} fill="#fff" stroke={BOOK_EDGE} strokeWidth="1.2" strokeLinejoin="round" />
        <path d={MARK.rightPage} fill="#fff" stroke={BOOK_EDGE} strokeWidth="1.2" strokeLinejoin="round" />
        <path d={MARK.star} fill={STAR_COLOR} stroke={STAR_EDGE} strokeWidth="0.8" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
