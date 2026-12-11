"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import { useT } from "@/i18n";
import { AttendanceBar, StatusBadge, useSchedule } from "./parts";
import { addSession, checkIn, fetchCourseSessions, makeWeekSessions } from "@/redux/apiCalls/scheduleApicalls";

const EARLY = 15 * 60000;

function CheckInForm({ session, courseId }) {
  const t = useT();
  const dispatch = useDispatch();
  const [code, setCode] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return toast.error(t("schedule.codeFormat"));
    if (await dispatch(checkIn(session._id, code, courseId))) setCode("");
  };
  return (
    <form onSubmit={submit} className="checkin-form">
      <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" inputMode="numeric" className="ltr" />
      <button className="courses-button">{t("schedule.checkIn")}</button>
    </form>
  );
}

function AddSessionForm({ courseId }) {
  const t = useT();
  const dispatch = useDispatch();
  const [form, setForm] = useState({ title: "", startsAt: "", durationMinutes: "60", room: "", meetingLink: "" });
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error(t("schedule.titleRequired"));
    if (!form.startsAt) return toast.error(t("schedule.startRequired"));
    // datetime-local is the viewer's own clock, which for the academy is Cairo
    const ok = await dispatch(
      addSession(courseId, { ...form, startsAt: new Date(form.startsAt).toISOString(), durationMinutes: Number(form.durationMinutes) })
    );
    if (ok) setForm({ title: "", startsAt: "", durationMinutes: "60", room: "", meetingLink: "" });
  };
  return (
    <form onSubmit={submit} className="schedule-form" style={{ marginTop: 12 }}>
      <label>
        {t("schedule.sessionTitle")}
        <input value={form.title} onChange={set("title")} />
      </label>
      <label>
        {t("schedule.startsAt")}
        <input type="datetime-local" value={form.startsAt} onChange={set("startsAt")} />
      </label>
      <label>
        {t("schedule.duration")}
        <input type="number" min="5" max="600" value={form.durationMinutes} onChange={set("durationMinutes")} className="ltr" />
      </label>
      <label>
        {t("schedule.room")}
        <input value={form.room} onChange={set("room")} />
      </label>
      <label>
        {t("schedule.meetingLink")}
        <input value={form.meetingLink} onChange={set("meetingLink")} placeholder="https://meet.google.com/..." className="ltr" />
      </label>
      <button className="courses-button">{t("schedule.addSession")}</button>
    </form>
  );
}

// the "Class schedule" section of a course page
export default function CourseSessions({ courseId }) {
  const t = useT();
  const dispatch = useDispatch();
  const { when, time } = useSchedule();
  const data = useSelector((state) => state.schedule.courseSessions);
  const { student } = useSelector((state) => state.authstudent);
  const [showPast, setShowPast] = useState(false);
  const [adding, setAdding] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    dispatch(fetchCourseSessions(courseId));
    // keep "now / open check-in" fresh while the page stays open
    const id = setInterval(() => {
      setNow(Date.now());
      dispatch(fetchCourseSessions(courseId));
    }, 60000);
    return () => clearInterval(id);
  }, [dispatch, courseId]);

  if (!data || data.courseId !== courseId || data.hidden) return null;
  const { sessions, canManage, myStats } = data;
  if (!canManage && sessions.length === 0) return null;

  const endOf = (s) => new Date(s.startsAt).getTime() + s.durationMinutes * 60000;
  const upcoming = sessions.filter((s) => endOf(s) >= now);
  const past = sessions.filter((s) => endOf(s) < now).reverse();
  const shown = showPast ? past : upcoming;

  return (
    <div className="schedule-box" style={{ marginTop: 20 }}>
      <h2>
        <i className="bi bi-calendar-event"></i> {t("schedule.courseTitle")}
        {myStats && <AttendanceBar percent={myStats.percent} />}
      </h2>
      <div className="schedule-actions" style={{ marginBottom: 10 }}>
        <button className={`courses-button ${showPast ? "secondary" : ""}`} onClick={() => setShowPast(false)}>
          {t("schedule.upcoming", { n: upcoming.length })}
        </button>
        <button className={`courses-button ${showPast ? "" : "secondary"}`} onClick={() => setShowPast(true)}>
          {t("schedule.past", { n: past.length })}
        </button>
        {canManage && (
          <>
            <button className="courses-button secondary" onClick={() => setAdding((a) => !a)}>
              <i className="bi bi-plus-lg"></i> {t("schedule.addSession")}
            </button>
            <button className="courses-button secondary" onClick={() => dispatch(makeWeekSessions(courseId, "this"))}>
              {t("schedule.fromTimetableThis")}
            </button>
            <button className="courses-button secondary" onClick={() => dispatch(makeWeekSessions(courseId, "next"))}>
              {t("schedule.fromTimetableNext")}
            </button>
            <Link href={`/courses/${courseId}/attendance`} className="courses-button secondary">
              <i className="bi bi-people"></i> {t("schedule.courseAttendanceTitle")}
            </Link>
          </>
        )}
      </div>
      {canManage && adding && <AddSessionForm courseId={courseId} />}
      {shown.length === 0 ? (
        <p>{t(showPast ? "schedule.noPast" : "schedule.noUpcoming")}</p>
      ) : (
        <ul className="session-list">
          {shown.map((s) => {
            const start = new Date(s.startsAt).getTime();
            const live = now >= start - EARLY && now <= endOf(s);
            return (
              <li key={s._id} className={`session-item ${live ? "now" : ""}`}>
                <span className="session-title">
                  <b>{s.title}</b>
                  <br />
                  <small>
                    {when(s.startsAt)} – {time(endOf(s))}
                    {s.room && ` · ${s.room}`}
                  </small>
                </span>
                {live && <span className="course-badge green">{t("schedule.now")}</span>}
                {s.meetingLink && (live || canManage) && (
                  <a href={s.meetingLink} target="_blank" rel="noreferrer" className="courses-button">
                    <i className="bi bi-camera-video"></i> {t("schedule.join")}
                  </a>
                )}
                {s.recording && (
                  <Link href={`/posts/details/${s.recording._id}`} className="courses-button secondary">
                    <i className="bi bi-play-btn"></i> {t("schedule.recording")}
                  </Link>
                )}
                {student && !canManage && end(s, now) && <StatusBadge status={s.myStatus} />}
                {student && live && s.checkInOpen && !s.myStatus && <CheckInForm session={s} courseId={courseId} />}
                {student && live && !s.checkInOpen && !s.myStatus && <small>{t("schedule.checkInSoon")}</small>}
                {student && live && s.myStatus && <StatusBadge status={s.myStatus} />}
                {canManage && (
                  <>
                    {s.counts && (
                      <small>
                        {t("schedule.countsShort", s.counts)}
                        {s.checkInOpen && ` · ${t("schedule.checkInIsOpen")}`}
                      </small>
                    )}
                    <Link href={`/sessions/${s._id}`} className="courses-button secondary">
                      <i className="bi bi-list-check"></i> {t("schedule.takeAttendance")}
                    </Link>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// a session that has ended (its mark is final)
const end = (s, now) => new Date(s.startsAt).getTime() + s.durationMinutes * 60000 < now;
