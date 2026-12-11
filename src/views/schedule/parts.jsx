"use client";
import { useLang, useT } from "@/i18n";
import { TIME_ZONE } from "@/lib/time";
import "./schedule.css";
import "./teacher.css";

const localeOf = (lang) => (lang === "ar" ? "ar-EG" : "en-GB");
export const STATUSES = ["present", "late", "absent", "excused"];
export const statusColor = { present: "green", late: "yellow", absent: "red", excused: "" };

// dates and times always shown on the academy's clock (Cairo), in the page language
export function useSchedule() {
  const lang = useLang();
  const locale = localeOf(lang);
  const fmt = (options) => new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, ...options });
  return {
    dayName: (dayOfWeek) => fmt({ weekday: "long" }).format(new Date(Date.UTC(2026, 0, 4 + dayOfWeek, 12))), // 4 Jan 2026 is a Sunday
    when: (date) => fmt({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(date)),
    time: (date) => fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(date)),
    monthTitle: (date) => fmt({ month: "long", year: "numeric" }).format(new Date(date)),
    dayKey: (date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(date)), // 2026-11-07
  };
}

export function StatusBadge({ status }) {
  const t = useT();
  if (!status) return <span className="course-badge">{t("schedule.notMarked")}</span>;
  return <span className={`course-badge ${statusColor[status]}`}>{t(`schedule.status.${status}`)}</span>;
}

// "83%" with a bar; red under 75%
export function AttendanceBar({ percent }) {
  const t = useT();
  if (percent === null || percent === undefined) return <span className="attendance-none">{t("schedule.noPastSessions")}</span>;
  const low = percent < 75;
  return (
    <span className={`attendance-bar ${low ? "low" : ""}`} title={low ? t("schedule.lowWarning") : ""}>
      <span className="attendance-fill" style={{ width: `${percent}%` }}></span>
      <b className="ltr">{percent}%</b>
    </span>
  );
}

// the week as 7 columns (Sunday first); each slot shows course, class and room
export function WeekGrid({ slots, onRemove, showClass = true }) {
  const t = useT();
  const { dayName } = useSchedule();
  return (
    <div className="week-grid">
      {[0, 1, 2, 3, 4, 5, 6].map((day) => {
        const today = slots.filter((s) => s.dayOfWeek === day);
        return (
          <div key={day} className="week-day">
            <h4>{dayName(day)}</h4>
            {today.length === 0 && <p className="week-empty">—</p>}
            {today.map((s) => (
              <div key={s._id} className="week-slot">
                <b className="ltr">
                  {s.startTime}–{s.endTime}
                </b>
                <span>{s.course?.title}</span>
                {showClass && s.classGroup?.name && <small>{s.classGroup.name}</small>}
                {s.course?.teacher?.username && <small>{s.course.teacher.username}</small>}
                {s.room && (
                  <small>
                    <i className="bi bi-geo-alt"></i> {s.room}
                  </small>
                )}
                {s.meetingLink && (
                  <a href={s.meetingLink} target="_blank" rel="noreferrer">
                    <i className="bi bi-camera-video"></i> {t("schedule.online")}
                  </a>
                )}
                {onRemove && (
                  <button className="week-remove" onClick={() => onRemove(s)} aria-label={t("common.delete")}>
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
