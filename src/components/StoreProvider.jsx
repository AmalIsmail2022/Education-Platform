"use client";
import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { ToastContainer, toast } from "react-toastify";
import { makeStore } from "@/redux/store";
import { authActions } from "@/redux/slices/authSlice";
import { studentActions } from "@/redux/slices/studentSlice";
import { parentActions } from "@/redux/slices/parentSlice";
import request from "@/utils/request";
import { LANG_COOKIE, dirOf, setCurrentLang, t, useLang } from "@/i18n";

// the token's payload (the server checks the signature; here we only read exp/kind)
function tokenPayload(token) {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

// saved logins are dropped when the token is missing, expired, or older than
// expiring logins (no `kind`) or device-bound student logins (no `dev`),
// so nobody is shown as logged in with a dead token
function readSavedLogin(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    const payload = saved?.token ? tokenPayload(saved.token) : null;
    const current = payload?.kind && (payload.kind !== "student" || payload.dev);
    if (current && payload.exp * 1000 > Date.now()) return saved;
    localStorage.removeItem(key);
    return null;
  } catch {
    return null;
  }
}

// keeps <html lang dir>, the cookie and the thunks' language in step with the store
function LanguageSync() {
  const lang = useLang();
  useEffect(() => {
    setCurrentLang(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = dirOf(lang);
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  }, [lang]);
  return <ToastContainer position="top-center" rtl={lang === "ar"} />;
}

export default function StoreProvider({ lang, children }) {
  const [store] = useState(() => {
    setCurrentLang(lang);
    return makeStore(lang);
  });

  // localStorage only exists in the browser, so the saved logins are loaded
  // after the first render; pages wait for auth.ready before redirecting
  useEffect(() => {
    store.dispatch(authActions.hydrate(readSavedLogin("userInfo")));
    store.dispatch(studentActions.hydrate(readSavedLogin("studentInfo")));
    store.dispatch(parentActions.hydrate(readSavedLogin("parentInfo")));
  }, [store]);

  // when the server rejects a token (expired, revoked), log out the account it belonged to
  useEffect(() => {
    const id = request.interceptors.response.use(undefined, (error) => {
      const { status, data } = error.response ?? {};
      if (status === 401 && /token|signed out/.test(data?.message ?? "")) {
        const sent = error.config?.headers?.Authorization;
        const { auth, authstudent, authparent } = store.getState();
        let loggedOut = false;
        if (auth.user && sent === "Bearer " + auth.user.token) {
          localStorage.removeItem("userInfo");
          store.dispatch(authActions.logout());
          loggedOut = true;
        }
        if (authstudent.student && sent === "Bearer " + authstudent.student.token) {
          localStorage.removeItem("studentInfo");
          store.dispatch(studentActions.logout());
          loggedOut = true;
        }
        if (authparent.parent && sent === "Bearer " + authparent.parent.token) {
          localStorage.removeItem("parentInfo");
          store.dispatch(parentActions.logout());
          loggedOut = true;
        }
        if (loggedOut) {
          toast.info(t("auth.sessionEnded"), { toastId: "session-ended" });
        }
      }
      return Promise.reject(error);
    });
    return () => request.interceptors.response.eject(id);
  }, [store]);

  return (
    <Provider store={store}>
      <LanguageSync />
      {children}
    </Provider>
  );
}
