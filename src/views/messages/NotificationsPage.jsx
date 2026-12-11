"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { deleteNotification, fetchNotifications, markNotificationsRead } from "@/redux/apiCalls/notifyApicalls";
import { NOTIFY_ICONS, useNotificationText } from "@/components/header/NotificationBell";
import { Fact, PageTop } from "@/components/ui-page/UiPage";
import { useDates, useT } from "@/i18n";
import "./messages.css";

// every notification of the logged-in person, newest first
export default function NotificationsPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const { ago } = useDates();
  const text = useNotificationText();
  const { list, more, unread } = useSelector((state) => state.notify);
  // parents get a way back to their dashboard (the page is shared with teachers and students)
  const parentOnly = useSelector((state) => !state.auth.user && !state.authstudent.student && !!state.authparent.parent);
  const teacherOnly = useSelector((state) => !!state.auth.user && !state.authstudent.student && !state.authparent.parent);

  useEffect(() => {
    dispatch(fetchNotifications());
  }, [dispatch]);

  const open = (n) => {
    if (!n.readAt) dispatch(markNotificationsRead([n._id]));
    if (n.link) router.push(n.link);
  };

  return (
    <section className="ui-page msg-page">
      <PageTop
        eyebrow={t("notify.title")}
        icon="bi-bell"
        title={t("notify.heroTitle")}
        text={t("notify.heroText")}
        back={parentOnly ? { href: "/parent", label: t("parent.menu") } : teacherOnly ? { href: "/teacher-dashboard", label: t("dash.menu") } : null}
      >
        <Fact icon="bi-bell-fill" value={unread} label={t("notify.unreadCount")} />
        {unread > 0 && (
          <Fact
            icon="bi-check2-all"
            value={t("notify.markAll")}
            label={t("notify.markAllHint")}
            actionIcon="bi-check-lg"
            onClick={() => dispatch(markNotificationsRead(null))}
          />
        )}
      </PageTop>
      <div className="ui-body notify-body">
        {list.length === 0 ? (
          <div className="msg-pick notify-none">
            <span className="msg-pick-icon">
              <i className="bi bi-bell-slash"></i>
            </span>
            <p>{t("notify.empty")}</p>
          </div>
        ) : (
          <ul className="notify-list">
            {list.map((n) => (
              <li key={n._id} className={`notify-row ${n.readAt ? "" : "notify-unread"}`}>
                <button type="button" className="notify-open" onClick={() => open(n)}>
                  <span className="notify-icon">
                    <i className={`bi ${NOTIFY_ICONS[n.type] ?? "bi-bell"}`}></i>
                  </span>
                  <span className="notify-main">
                    <span className="notify-text">{text(n)}</span>
                    {n.type === "paymentRejected" && n.data?.reason && <span className="notify-extra">{n.data.reason}</span>}
                    <span className="notify-time">
                      <i className="bi bi-clock"></i> {ago(n.createdAt)}
                    </span>
                  </span>
                  {!n.readAt && <span className="msg-dot" aria-hidden="true"></span>}
                </button>
                <button type="button" className="notify-delete" title={t("common.delete")} aria-label={t("common.delete")} onClick={() => dispatch(deleteNotification(n._id))}>
                  <i className="bi bi-x-lg"></i>
                </button>
              </li>
            ))}
          </ul>
        )}
        {more && (
          <button type="button" className="ui-btn ui-btn-soft msg-more" onClick={() => dispatch(fetchNotifications(list[list.length - 1].createdAt))}>
            <i className="bi bi-arrow-down-circle"></i> {t("notify.older")}
          </button>
        )}
      </div>
    </section>
  );
}
