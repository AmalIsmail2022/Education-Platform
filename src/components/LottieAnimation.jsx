"use client";
import dynamic from "next/dynamic";

// lottie touches `document` when imported, so load it in the browser only.
// lottie-react 3 has no default export: the component is the named `Lottie`.
const Lottie = dynamic(() => import("lottie-react").then((m) => m.Lottie), { ssr: false });

// callers pass `animationData` (the version 2 name); version 3 calls it `src`
// and no longer plays or loops unless asked
export default function LottieAnimation({ animationData, src, autoplay = true, loop = true, ...props }) {
  return <Lottie src={src ?? animationData} autoplay={autoplay} loop={loop} {...props} />;
}
