"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// false while React hydrates the server HTML (and on the server), true after.
// Parts of a page can hydrate after the saved login was loaded from
// localStorage; anything that depends on the login must render what the server
// rendered (nothing) until then, or React reports a hydration mismatch (#418).
export default function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
