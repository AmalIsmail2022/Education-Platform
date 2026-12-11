"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import { useT } from "@/i18n";
import Loader from "@/components/loader/Loader";
import { Fact, PageTop, Panel } from "@/components/ui-page/UiPage";
import { confirmDelete } from "@/utils/swal";
import { STATUSES, useSchedule } from "./parts";
import { deleteSession, fetchSession, saveRoster, toggleCheckIn, updateSession } from "@/redux/apiCalls/scheduleApicalls";

// the teacher's attendance page for one session
export default function SessionPage() {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const { id } = useParams();
  const { when, time } = useSchedule();
  const data = useSelector((state) => state.schedule.session);
  const [marks, setMarks] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchSession(id));
  }, [dispatch, id]);

  const ready = data?.session?._id === id;
  // start from what is saved; local changes on top
  const current = (row) => marks[row.student._id] ?? row.status;
  const changed = ready ? data.roster.filter((r) => marks[r.student._id] && marks[r.student._id] !== r.status) : [];
  if (!ready) {
    return (
      <section className="ui-page">
        <PageTop eyebrow={t("teacher.sessionEyebrow")} icon="bi-easel" title="…" />
        <div className="ui-body">
          <Loader label={t("common.loading")} />
        </div>
      </section>
    );
  }
  const { session, course, roster, lectures } = data;
  const marked = roster.filter((r) => current(r)).length;
  const here = roster.filter((r) => ["present", "late"].includes(current(r))).length;

  const markAll = (status) => setMarks(Object.fromEntries(roster.map((r) => [r.student._id, status])));
  const save = async () => {
    setSaving(true);
    const records = roster.filter((r) => current(r)).map((r) => ({ student: r.student._id, status: current(r) }));
    if (await dispatch(saveRoster(id, records))) setMarks({});
    setSaving(false);
  };
  const remove = () =>
    confirmDelete(t("schedule.deleteText")).then(async (ok) => {
      if (ok && (await dispatch(deleteSession(id)))) router.push(`/courses/${course._id}`);
    });

  return (
    <section className="ui-page ss">
      <PageTop
        eyebrow={t("teacher.sessionEyebrow")}
        icon="bi-easel"
        title={session.title}
        text={`${when(session.startsAt)} – ${time(new Date(session.startsAt).getTime() + session.durationMinutes * 60000)}${session.room ? ` · ${session.room}` : ""}`}
        back={{ href: `/courses/${course._id}`, label: course.title }}
      >
        <Fact icon="bi-person-check-fill" value={`${here} / ${roster.length}`} label={t("teacher.here")} />
        <Fact icon="bi-list-check" value={`${marked} / ${roster.length}`} label={t("teacher.marked")} />
        {session.meetingLink && (
          <a href={session.meetingLink} target="_blank" rel="noreferrer" className="ui-btn ui-btn-primary">
            <i className="bi bi-camera-video"></i> {t("schedule.join")}
          </a>
        )}
      </PageTop>

      <div className="ui-body ui-in">
        <div className="ui-grid ss-top">
          <Panel icon="bi-qr-code" title={t("schedule.checkInTitle")} list={false}>
            {session.checkInOpen ? (
              <>
                <p className="ui-hint">{t("schedule.showCode")}</p>
                <div className="checkin-code ss-code ltr">{session.checkInCode}</div>
                <div className="ss-actions">
                  <button className="ui-btn ui-btn-soft" onClick={() => dispatch(fetchSession(id))}>
                    <i className="bi bi-arrow-clockwise"></i> {t("schedule.refreshList")}
                  </button>
                  <button className="ui-btn ui-btn-danger" onClick={() => dispatch(toggleCheckIn(id, false))}>
                    <i className="bi bi-lock"></i> {t("schedule.closeCheckIn")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="ui-hint">{t("schedule.checkInHelp")}</p>
                <div className="ss-actions">
                  <button className="ui-btn ui-btn-primary" onClick={() => dispatch(toggleCheckIn(id, true))}>
                    <i className="bi bi-unlock"></i> {t("schedule.openCheckIn")}
                  </button>
                </div>
              </>
            )}
          </Panel>

          <Panel icon="bi-play-btn" title={t("schedule.recordingTitle")} list={false}>
            <p className="ui-hint">{t("schedule.recordingHelp")}</p>
            <div className="ss-actions">
              <select
                value={session.recording ?? ""}
                onChange={(e) => dispatch(updateSession(id, { recording: e.target.value || null }))}
                className="ui-form-input ss-select"
              >
                <option value="">{t("schedule.noRecording")}</option>
                {lectures.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.title}
                  </option>
                ))}
              </select>
              <Link href={`/create-post?course=${course._id}`} className="ui-btn ui-btn-soft">
                <i className="bi bi-cloud-arrow-up"></i> {t("schedule.uploadRecording")}
              </Link>
            </div>
          </Panel>
        </div>

        <Panel
          icon="bi-list-check"
          title={t("schedule.rosterTitle", { n: roster.length })}
          list={false}
          className="ss-roster"
          action={
            roster.length > 0 && (
              <span className="ss-markall">
                <small>{t("schedule.markAll")}:</small>
                {STATUSES.map((s) => (
                  <button key={s} type="button" className={`ss-mark-all ${s}`} onClick={() => markAll(s)}>
                    {t(`schedule.status.${s}`)}
                  </button>
                ))}
              </span>
            )
          }
        >
          {roster.length === 0 ? (
            <p className="ui-empty">
              <i className="bi bi-people"></i> {t("schedule.noStudents")}
            </p>
          ) : (
            <ul className="ui-list">
              {roster.map((r) => (
                <li key={r.student._id} className={`ui-item ui-item-wrap ss-row ${current(r) ?? ""}`}>
                  <span className="ui-item-text">
                    <b>{r.student.studentname}</b>
                    {r.self && !marks[r.student._id] && (
                      <small>
                        <i className="bi bi-qr-code-scan"></i> {t("schedule.selfCheckIn")}
                      </small>
                    )}
                  </span>
                  <div className="mark-buttons">
                    {STATUSES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={current(r) === s}
                        className={`${s} ${current(r) === s ? "on" : ""}`}
                        onClick={() => setMarks((m) => ({ ...m, [r.student._id]: s }))}
                      >
                        {t(`schedule.status.${s}`)}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="ui-form-foot ss-foot">
            <small className="ui-hint">{t("schedule.teacherWins")}</small>
            <button className="ui-btn ui-btn-primary" onClick={save} disabled={saving || roster.length === 0}>
              <i className="bi bi-save"></i> {t("schedule.saveRoster")}
              {changed.length > 0 && ` (${changed.length})`}
            </button>
          </div>
        </Panel>

        <div className="ss-danger">
          <button className="ui-btn ui-btn-danger" onClick={remove}>
            <i className="bi bi-trash3"></i> {t("schedule.deleteSession")}
          </button>
        </div>
      </div>
    </section>
  );
}
