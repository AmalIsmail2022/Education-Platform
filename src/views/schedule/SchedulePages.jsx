"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import { useT } from "@/i18n";
import Loader from "@/components/loader/Loader";
import { Fact, PageTop, Stat } from "@/components/ui-page/UiPage";
import { AttendanceBar, StatusBadge, WeekGrid, useSchedule } from "./parts";
import {
  fetchCalendar,
  fetchCalendarLink,
  fetchCourseAttendance,
  fetchMyAttendance,
  fetchMyTimetable,
} from "@/redux/apiCalls/scheduleApicalls";

// "add to my phone's calendar": the private feed address
function SubscribeBox() {
  const t = useT();
  const dispatch = useDispatch();
  const [link, setLink] = useState(null);
  const show = async () => setLink(await dispatch(fetchCalendarLink()));
  return (
    <div className="schedule-box">
      <h3>
        <i className="bi bi-phone"></i> {t("schedule.subscribeTitle")}
      </h3>
      <p>{t("schedule.subscribeText")}</p>
      {!link ? (
        <button className="ui-btn ui-btn-soft" onClick={show}>
          {t("schedule.subscribeShow")}
        </button>
      ) : (
        <div className="schedule-actions">
          <a className="ui-btn ui-btn-primary" href={link.webcal}>
            <i className="bi bi-calendar-plus"></i> {t("schedule.subscribeOpen")}
          </a>
          <button
            className="ui-btn ui-btn-soft"
            onClick={() => navigator.clipboard?.writeText(link.url).then(() => toast.info(t("wallet.copied")))}
          >
            <i className="bi bi-copy"></i> {t("schedule.copyLink")}
          </button>
          <p className="subscribe-link ltr">{link.url}</p>
          <small>{t("schedule.subscribePrivate")}</small>
        </div>
      )}
    </div>
  );
}

/* ---------- /timetable ---------- */

export function TimetablePage() {
  const t = useT();
  const dispatch = useDispatch();
  const slots = useSelector((state) => state.schedule.mySlots);
  const { student } = useSelector((state) => state.authstudent);
  const { user } = useSelector((state) => state.auth);
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchMyTimetable());
  }, [dispatch]);
  const days = new Set((slots ?? []).map((s) => s.dayOfWeek)).size;
  return (
    <section className="ui-page">
      <PageTop
        eyebrow={t("schedule.menuTimetable")}
        icon="bi-table"
        title={t("schedule.timetableTitle")}
        text={t("student.timetableText")}
        back={student ? { href: "/dashboard", label: t("dash.menu") } : user ? { href: "/teacher-dashboard", label: t("dash.menu") } : null}
      >
        <Fact icon="bi-clock" value={slots ? slots.length : "—"} label={t("student.weeklySessions")} />
        <Fact icon="bi-calendar-week" value={slots ? days : "—"} label={t("student.schoolDays")} />
        <Fact href="/calendar" icon="bi-calendar3" value={t("schedule.menuCalendar")} label={t("student.byMonth")} />
      </PageTop>
      <div className="ui-body ui-in">
      <div className="schedule-box">
        <h2>
          <i className="bi bi-table"></i> {t("schedule.timetableTitle")}
        </h2>
        {slots === null ? <Loader label={t("common.loading")} /> : slots.length === 0 ? (
          <p>{t(student ? "schedule.noTimetableStudent" : "schedule.noTimetableTeacher")}</p>
        ) : (
          <WeekGrid slots={slots} />
        )}
      </div>
      <div className="schedule-actions" style={{ marginBottom: 16 }}>
        <Link href="/calendar" className="ui-btn ui-btn-soft">
          <i className="bi bi-calendar3"></i> {t("schedule.menuCalendar")}
        </Link>
        {student && (
          <Link href="/my-attendance" className="ui-btn ui-btn-soft">
            <i className="bi bi-person-check"></i> {t("schedule.menuAttendance")}
          </Link>
        )}
      </div>
      <SubscribeBox />
      </div>
    </section>
  );
}

/* ---------- /calendar ---------- */

// the 6 weeks (42 days) shown for a month, Sunday first
function monthCells(year, month) {
  const first = new Date(Date.UTC(year, month, 1, 12));
  const start = new Date(first);
  start.setUTCDate(1 - first.getUTCDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return d;
  });
}

export function CalendarPage() {
  const t = useT();
  const dispatch = useDispatch();
  const { dayName, monthTitle, dayKey, time } = useSchedule();
  const calendar = useSelector((state) => state.schedule.calendar);
  const { student } = useSelector((state) => state.authstudent);
  const { user } = useSelector((state) => state.auth);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const cells = useMemo(() => monthCells(month.year, month.month), [month]);

  useEffect(() => {
    window.scrollTo(0, 0);
    const from = new Date(cells[0].getTime() - 12 * 3600e3);
    const to = new Date(cells[41].getTime() + 36 * 3600e3);
    dispatch(fetchCalendar(from, to));
  }, [dispatch, cells]);

  const byDay = {};
  for (const item of calendar?.items ?? []) (byDay[dayKey(item.startsAt)] ??= []).push(item);
  const todayKey = dayKey(new Date());
  const move = (n) =>
    setMonth(({ year, month: m }) => {
      const d = new Date(year, m + n, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const items = calendar?.items ?? [];
  const inMonth = items.filter((i) => new Date(i.startsAt).getMonth() === month.month);
  return (
    <section className="ui-page">
      <PageTop
        eyebrow={t("schedule.menuCalendar")}
        icon="bi-calendar3"
        title={t("schedule.calendarTitle")}
        text={t("student.calendarText")}
        back={student ? { href: "/dashboard", label: t("dash.menu") } : user ? { href: "/teacher-dashboard", label: t("dash.menu") } : null}
      >
        <Fact icon="bi-camera-video" value={calendar ? inMonth.filter((i) => i.kind !== "homework").length : "—"} label={t("schedule.legendSession")} />
        <Fact icon="bi-journal-check" value={calendar ? inMonth.filter((i) => i.kind === "homework").length : "—"} label={t("schedule.legendHomework")} />
        <Fact href="/timetable" icon="bi-table" value={t("schedule.menuTimetable")} label={t("student.weekly")} />
      </PageTop>
      <div className="ui-body ui-in">
      <div className="schedule-box">
        <div className="schedule-actions" style={{ justifyContent: "space-between", marginBottom: 10 }}>
          <button className="ui-btn ui-btn-soft" onClick={() => move(-1)} aria-label={t("schedule.prevMonth")}>
            <i className="bi bi-chevron-left"></i>
          </button>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{monthTitle(new Date(Date.UTC(month.year, month.month, 15)))}</h2>
          <button className="ui-btn ui-btn-soft" onClick={() => move(1)} aria-label={t("schedule.nextMonth")}>
            <i className="bi bi-chevron-right"></i>
          </button>
        </div>
        <div className="month-grid">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <div key={d} className="month-head">
              {dayName(d).slice(0, 3)}
            </div>
          ))}
          {cells.map((d) => {
            const key = d.toISOString().slice(0, 10);
            return (
              <div key={key} className={`month-cell ${d.getUTCMonth() !== month.month ? "other" : ""} ${key === todayKey ? "today" : ""}`}>
                <div className="month-day">{d.getUTCDate()}</div>
                {(byDay[key] ?? []).map((item) => (
                  <Link
                    key={item.kind + item._id}
                    href={item.kind === "homework" ? `/posts/details/${item._id}` : `/courses/${item.course?._id}`}
                    className={`month-item ${item.kind}`}
                    title={`${item.title} — ${item.course?.title ?? ""}`}
                  >
                    {item.kind === "homework" ? <i className="bi bi-journal-check"></i> : <b className="ltr">{time(item.startsAt)}</b>}{" "}
                    <span>{item.title}</span>
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
        <p style={{ marginTop: 8 }}>
          <span className="month-item" style={{ display: "inline-block" }}>
            {t("schedule.legendSession")}
          </span>{" "}
          <span className="month-item homework" style={{ display: "inline-block" }}>
            {t("schedule.legendHomework")}
          </span>
        </p>
      </div>
      <SubscribeBox />
      </div>
    </section>
  );
}

/* ---------- /my-attendance ---------- */

export function MyAttendancePage() {
  const t = useT();
  const dispatch = useDispatch();
  const { when } = useSchedule();
  const data = useSelector((state) => state.schedule.myAttendance);
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchMyAttendance());
  }, [dispatch]);
  // all courses together: (present + late) / (past - excused)
  const sum = (key) => (data ?? []).reduce((n, c) => n + (c.stats[key] ?? 0), 0);
  const counted = sum("total") - sum("excused");
  const overall = data && counted > 0 ? Math.round(((sum("present") + sum("late")) / counted) * 100) : null;
  return (
    <section className="ui-page">
      <PageTop
        eyebrow={t("schedule.menuAttendance")}
        icon="bi-check2-square"
        title={t("schedule.myAttendanceTitle")}
        text={t("schedule.howCounted")}
        back={{ href: "/dashboard", label: t("dash.menu") }}
      />
      <div className="ui-body ui-in">
      {!data ? (
        <Loader label={t("common.loading")} />
      ) : data.length === 0 ? (
        <p className="ui-empty ui-empty-box">
          <i className="bi bi-calendar2-x"></i> {t("schedule.noAttendance")}
        </p>
      ) : (
        <div className="ui-card">
          <div className="ui-stats">
            <Stat tone={overall !== null && overall < 75 ? "red" : "violet"} ring ringValue={overall} value={overall !== null ? `${overall}%` : "—"} label={t("student.overall")} />
            <Stat tone="green" icon="bi-check2-circle" value={sum("present")} label={t("schedule.status.present")} />
            <Stat tone="amber" icon="bi-clock-history" value={sum("late")} label={t("schedule.status.late")} />
            <Stat tone="red" icon="bi-x-circle" value={sum("absent")} label={t("schedule.status.absent")} />
            <Stat tone="blue" icon="bi-shield-check" value={sum("excused")} label={t("schedule.status.excused")} />
          </div>
        </div>
      )}
      {data?.map(({ course, stats, sessions }) => (
        <div key={course._id} className="schedule-box">
          <h3>
            <i className="bi bi-journal-bookmark"></i>
            <Link href={`/courses/${course._id}`} className="sd-item-link">{course.title}</Link> <AttendanceBar percent={stats.percent} />
          </h3>
          {stats.percent !== null && stats.percent < 75 && (
            <div className="ui-alert tone-red" style={{ marginBottom: 10 }}>
              <i className="bi bi-person-exclamation"></i> <span>{t("schedule.lowWarning")}</span>
            </div>
          )}
          <p>{t("schedule.counts", stats)}</p>
          <ul className="session-list">
            {sessions.map((s) => (
              <li key={s._id} className="session-item">
                <span className="session-title">{s.title}</span>
                <small>{when(s.startsAt)}</small>
                <StatusBadge status={s.status} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      </div>
    </section>
  );
}

/* ---------- /courses/[id]/attendance ---------- */

export function CourseAttendancePage({ courseId }) {
  const t = useT();
  const dispatch = useDispatch();
  const data = useSelector((state) => state.schedule.courseAttendance);
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchCourseAttendance(courseId));
  }, [dispatch, courseId]);
  const ready = data?.course?._id === courseId;
  const counted = ready ? data.rows.filter((r) => r.stats.percent !== null) : [];
  const average = counted.length ? Math.round(counted.reduce((s, r) => s + r.stats.percent, 0) / counted.length) : null;
  const low = counted.filter((r) => r.stats.percent < 75).length;
  const sum = (key) => (ready ? data.rows.reduce((n, r) => n + (r.stats[key] ?? 0), 0) : 0);
  return (
    <section className="ui-page ca">
      <PageTop
        eyebrow={ready ? data.course.title : t("schedule.courseAttendanceTitle")}
        icon="bi-person-check"
        title={t("schedule.courseAttendanceTitle")}
        text={ready ? `${t("schedule.pastSessions", { n: data.sessions })} · ${t("schedule.howCounted")}` : ""}
        back={{ href: `/courses/${courseId}`, label: ready ? data.course.title : t("lecture.back") }}
      >
        {ready && (
          <>
            <Fact icon="bi-calendar-check-fill" value={data.sessions} label={t("teacher.pastSessions")} />
            <Fact icon="bi-people-fill" value={data.rows.length} label={t("teacher.students")} />
            <Fact href={`/courses/${courseId}/grades`} icon="bi-journal-text" value={t("grades.gradebook")} label={data.course.title} />
          </>
        )}
      </PageTop>
      <div className="ui-body">
        {!ready ? (
          <Loader label={t("common.loading")} />
        ) : (
          <div className="ui-in">
            <div className="ui-card">
              <div className="ui-stats">
                <Stat
                  tone={average === null ? "violet" : average < 75 ? "red" : "green"}
                  ring
                  ringValue={average}
                  value={average === null ? "—" : `${average}%`}
                  label={t("teacher.avgAttendance")}
                />
                <Stat tone="green" icon="bi-check2-circle" value={sum("present")} label={t("schedule.status.present")} />
                <Stat tone="amber" icon="bi-clock-history" value={sum("late")} label={t("schedule.status.late")} />
                <Stat tone="red" icon="bi-x-circle" value={sum("absent")} label={t("schedule.status.absent")} />
                <Stat tone={low ? "red" : "blue"} icon="bi-person-exclamation" value={low} label={t("dash.lowAttendance")} />
              </div>
            </div>
            <div className="schedule-box">
              <h2>
                <i className="bi bi-people"></i> {t("teacher.studentsN", { n: data.rows.length })}
              </h2>
              {data.rows.length === 0 ? (
                <p className="ui-empty">
                  <i className="bi bi-people"></i> {t("schedule.noStudents")}
                </p>
              ) : (
                <div className="table-scroll">
                  <table className="attendance-table ca-table">
                    <thead>
                      <tr>
                        <th>{t("col.student")}</th>
                        <th>{t("schedule.colPercent")}</th>
                        {["present", "late", "absent", "excused"].map((s) => (
                          <th key={s}>{t(`schedule.status.${s}`)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map(({ student, stats }) => (
                        <tr key={student._id} className={stats.percent !== null && stats.percent < 75 ? "ca-low" : ""}>
                          <td>
                            <Link href={`/studentprofile/${student._id}`} className="sd-item-link ca-name">
                              {student.studentname}
                            </Link>
                          </td>
                          <td>
                            <AttendanceBar percent={stats.percent} />
                          </td>
                          <td>
                            <span className="ca-n tone-green">{stats.present}</span>
                          </td>
                          <td>
                            <span className="ca-n tone-amber">{stats.late}</span>
                          </td>
                          <td>
                            <span className="ca-n tone-red">{stats.absent}</span>
                          </td>
                          <td>
                            <span className="ca-n tone-blue">{stats.excused}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
