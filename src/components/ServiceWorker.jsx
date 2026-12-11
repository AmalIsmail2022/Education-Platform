"use client";
import { useEffect } from "react";

// registers public/sw.js (offline page + cached build files) in production only;
// in development it would serve stale build files while code changes
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
