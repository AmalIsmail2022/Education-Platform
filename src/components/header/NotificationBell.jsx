"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { fetchUnread, markNotificationsRead } from "@/redux/apiCalls/notifyApicalls";
import { activeToken } from "@/utils/token";
import { useDates, useT } from "@/i18n";
import "./bell.css";

const POLL_MS = 60 * 1000;

// icon of each kind of notification (Bootstrap Icons)
export const NOTIFY_ICONS = {
  lecture: "bi-play-btn",
  announcement: "bi-megaphone",
  grade: "bi-award",
  absence: "bi-person-x",
  code: "bi-wallet2",
  paymentApproved: "bi-check-circle",
  paymentRejected: "bi-x-circle",
  paymentRequest: "bi-cash-coin",
  invoiceIssued: "bi-receipt",
  invoiceDue: "bi-calendar-event",
  invoiceOverdue: "bi-exclamation-triangle",
  homeworkDue: "bi-journal-check",
  message: "bi-chat-dots",
  question: "bi-question-circle",
  reply: "bi-reply",
  digest: "bi-graph-down",
  accessExpiring: "bi-hourglass-split",
};

// the sentence of a notification in the reader's language
export function useNotificationText() {
  const t = useT();
  const { date } = useDates();
  return (n) => {
    const data = { ...n.data };
    if (data.date) data.date = date(data.date);
    return t(`notify.${n.type}${data.child ? "Child" : ""}`, data);
  };
}

const badge = (n) => (n > 99 ? "99+" : n);

export default function NotificationBell({ scroll }) {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const { ago } = useDates();
  const text = useNotificationText();
  const token = useSelector(activeToken);
  const { unread, messages, latest } = useSelector((state) => state.notify);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  // poll every minute while the tab is visible, and right away when it comes back
  useEffect(() => {
    if (!token) return;
    dispatch(fetchUnread());
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") dispatch(fetchUnread());
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && dispatch(fetchUnread());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [dispatch, token]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!token) return null;

  const go = (n) => {
    setOpen(false);
    if (!n.readAt) dispatch(markNotificationsRead([n._id]));
    if (n.link) router.push(n.link);
  };

  return (
    <div className="bell" ref={box}>
      <Link href="/messages" className={`bell-button ${scroll ? "" : "bell-dark"}`} title={t("messages.title")}>
        <i className="bi bi-envelope"></i>
        {messages > 0 && <span className="bell-badge">{badge(messages)}</span>}
      </Link>
      <button
        type="button"
        className={`bell-button ${scroll ? "" : "bell-dark"}`}
        title={t("notify.title")}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) dispatch(fetchUnread());
        }}
      >
        <i className="bi bi-bell"></i>
        {unread > 0 && <span className="bell-badge">{badge(unread)}</span>}
      </button>
      {open && (
        <div className="bell-panel">
          <div className="bell-panel-head">
            <b>{t("notify.title")}</b>
            {unread > 0 && (
              <button type="button" className="bell-link" onClick={() => dispatch(markNotificationsRead(null))}>
                {t("notify.markAll")}
              </button>
            )}
          </div>
          {latest.length === 0 && <p className="bell-empty">{t("notify.empty")}</p>}
          {latest.map((n) => (
            <button key={n._id} type="button" className={`bell-item ${n.readAt ? "" : "bell-unread"}`} onClick={() => go(n)}>
              <i className={`bi ${NOTIFY_ICONS[n.type] ?? "bi-bell"}`}></i>
              <span>
                <span className="bell-item-text">{text(n)}</span>
                <span className="bell-item-time">{ago(n.createdAt)}</span>
              </span>
            </button>
          ))}
          <Link href="/notifications" className="bell-all" onClick={() => setOpen(false)}>
            {t("notify.seeAll")}
          </Link>
        </div>
      )}
    </div>
  );
}
