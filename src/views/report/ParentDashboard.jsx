"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import "./report.css";
import "./parent.css";
import { useDates, useT } from "@/i18n";
import { useSchedule } from "@/views/schedule/parts";
import { GradeBadge } from "./ReportCard";
import { coverOf } from "@/lib/covers";
import Loader from "@/components/loader/Loader";
import { Fact, PageTop, Panel, Stat } from "@/components/ui-page/UiPage";
import { fetchParentDashboard } from "@/redux/apiCalls/parentApicalls";
import { Egp, InvoiceStatus, PaidBar } from "@/views/fees/FeePages";

const LOW_ATTENDANCE = 75;

// what a parent should look at first: late fees, low attendance, late homework
function alertsOf(child) {
  const list = [];
  const attendance = child.report?.summary.attendance;
  if (child.fees?.overdueAmount > 0) {
    list.push({ tone: "red", icon: "bi-exclamation-octagon", key: "parent.alertFees", vars: { n: child.fees.overdueAmount }, href: child.fees.nextDue?.invoice ? `/invoices/${child.fees.nextDue.invoice}` : null });
  }
  if (attendance != null && attendance < LOW_ATTENDANCE) {
    list.push({ tone: "amber", icon: "bi-person-exclamation", key: "parent.alertAttendance", vars: { n: attendance, absent: child.report.summary.absent ?? 0 } });
  }
  const late = child.due.filter((d) => d.overdue).length;
  if (late > 0) list.push({ tone: "amber", icon: "bi-journal-x", key: "parent.alertHomework", vars: { n: late } });
  return list;
}

// the server's default photo is a gray silhouette: show initials instead
const realPhoto = (url) => Boolean(url) && !url.includes("blank-profile");
const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

function CourseCard({ course, line }) {
  const t = useT();
  return (
    <article className="pd-course">
      <div className="pd-course-cover">
        <img src={coverOf(course)} alt="" loading="lazy" />
        <span className="pd-course-pct ltr">{course.progress.percent}%</span>
      </div>
      <div className="pd-course-body">
        <h4>{course.title}</h4>
        {course.teacher && (
          <small className="ui-muted">
            <i className="bi bi-person-video3"></i> {course.teacher.username}
          </small>
        )}
        <div className="ui-bar" role="progressbar" aria-valuenow={course.progress.percent} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${course.progress.percent}%` }}></span>
        </div>
        <small className="ui-muted">
          {t("progress.yours", { done: course.progress.completed, total: course.progress.total })}
          {course.attendance !== null && ` · ${t("report.attendance")}: ${course.attendance}%`}
        </small>
        {course.next && (
          <small className="pd-next">
            <i className="bi bi-play-circle"></i> {t("parent.nextLesson", { title: course.next.title })}
          </small>
        )}
        <div className="pd-course-foot">
          {line ? <GradeBadge grade={line.grade} /> : <span></span>}
          {course.teacher && (
            <Link href={`/messages?to=user:${course.teacher._id}`} className="ui-link">
              <i className="bi bi-chat-dots"></i> {t("parent.messageTeacher")}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

// one child: the same things the student sees on their dashboard, read-only
function Child({ child, term }) {
  const t = useT();
  const { date } = useDates();
  const { when } = useSchedule();
  const s = child.student;
  const report = child.report;
  const summary = report?.summary;
  const alerts = alertsOf(child);
  const lateDue = child.due.some((d) => d.overdue);

  return (
    <div className="pd-child ui-in">
      <div className="pd-profile">
        <div className="pd-profile-top">
          <img className="pd-avatar" src={s.profilePhoto?.url} alt="" />
          <div className="pd-profile-name">
            <h2>{s.studentname}</h2>
            <div className="pd-tags">
              <span className="pd-tag">
                <i className="bi bi-people"></i> {t("report.class")}: {child.className ?? "—"}
              </span>
              {term && (
                <span className="pd-tag">
                  <i className="bi bi-calendar3"></i> {term.name}
                </span>
              )}
              {summary?.grade && <GradeBadge grade={summary.grade} />}
            </div>
          </div>
          <Link href={`/report-card/${s._id}`} className="ui-btn ui-btn-primary">
            <i className="bi bi-file-earmark-text"></i> {t("report.open")}
          </Link>
        </div>

        <div className="ui-stats">
          <Stat tone="violet" ring ringValue={summary?.average} value={summary?.average != null ? `${summary.average}%` : "—"} label={t("parent.termAverage")} />
          <Stat
            tone={summary?.attendance != null && summary.attendance < LOW_ATTENDANCE ? "red" : "green"}
            ring
            ringValue={summary?.attendance}
            value={summary?.attendance != null ? `${summary.attendance}%` : "—"}
            label={t("report.attendance")}
          />
          <Stat tone={lateDue ? "red" : "pink"} icon="bi-journal-check" value={child.due.length} label={t("dash.due")} />
          <Stat tone="amber" icon="bi-wallet2" value={t("wallet.egp", { n: child.balance })} label={t("wallet.balance")} />
          {child.fees?.open > 0 && (
            <Stat
              tone={child.fees.overdueAmount > 0 ? "red" : "blue"}
              icon="bi-receipt"
              value={t("wallet.egp", { n: child.fees.remaining })}
              label={t(child.fees.overdueAmount > 0 ? "fees.statLate" : "fees.statLeft")}
            />
          )}
        </div>
      </div>

      <div className="ui-alerts">
        {alerts.length === 0 ? (
          <div className="ui-alert tone-green">
            <i className="bi bi-patch-check"></i> {t("parent.allGood", { name: s.studentname })}
          </div>
        ) : (
          alerts.map((a) => (
            <div key={a.key} className={`ui-alert tone-${a.tone}`}>
              <i className={`bi ${a.icon}`}></i>
              <span>{t(a.key, a.vars)}</span>
              {a.href && (
                <Link href={a.href} className="ui-link">
                  {t("fees.open")} <i className="bi bi-arrow-left-short ui-flip"></i>
                </Link>
              )}
            </div>
          ))
        )}
      </div>

      <h3 className="ui-section-title">
        <span className="ui-chip"><i className="bi bi-collection-play"></i></span> {t("parent.courses")}
      </h3>
      {child.courses.length === 0 ? (
        <p className="ui-empty ui-empty-box">
          <i className="bi bi-inbox"></i> {t("parent.noCourses")}
        </p>
      ) : (
        <div className="pd-courses">
          {child.courses.map((c) => (
            <CourseCard key={c._id} course={c} line={report?.courses.find((r) => r._id === c._id)} />
          ))}
        </div>
      )}

      <div className="ui-grid">
        <Panel icon="bi-journal-check" title={t("dash.dueTitle")} count={child.due.length} empty={child.due.length === 0 && t("parent.nothingDue")}>
          {child.due.map((d) => (
            <li key={d._id} className={`ui-item ${d.overdue ? "ui-item-late" : ""}`}>
              <span className="ui-item-text">
                <b>{d.title}</b>
                <small>{d.course}</small>
              </span>
              {d.dueDate && (
                <span className={`course-badge ${d.overdue ? "red" : "yellow"}`}>
                  {t(d.overdue ? "dash.overdue" : "lecture.due", { date: date(d.dueDate) })}
                </span>
              )}
            </li>
          ))}
        </Panel>

        <Panel icon="bi-award" title={t("dash.gradesTitle")} count={child.grades.length} empty={child.grades.length === 0 && t("dash.noGrades")} emptyIcon="bi-hourglass-split">
          {child.grades.map((g) => (
            <li key={g._id} className="ui-item">
              <span className="ui-item-text">
                <b>{g.lesson?.title ?? g.title}</b>
                {g.feedback && <small>{g.feedback}</small>}
              </span>
              <span className="ui-score ltr">
                {g.score} / {g.maxScore}
              </span>
            </li>
          ))}
        </Panel>

        <Panel icon="bi-patch-question" title={t("dash.quizzesTitle")} count={child.quizzes.length} empty={child.quizzes.length === 0 && t("parent.noQuizzes")}>
          {child.quizzes.map((q) => (
            <li key={q._id} className="ui-item">
              <span className="ui-item-text">
                <b>{q.title}</b>
                <small>
                  {q.course}
                  {q.closesAt && ` · ${t("quiz.closes", { date: date(q.closesAt) })}`}
                </small>
              </span>
              <span className="course-badge">{t(q.kind === "exam" ? "quiz.kindExam" : "quiz.kindQuiz")}</span>
            </li>
          ))}
        </Panel>

        <Panel icon="bi-calendar-event" title={t("dash.nextSessions")} count={child.upcoming.length} empty={child.upcoming.length === 0 && t("schedule.noUpcoming")} emptyIcon="bi-calendar2-x">
          {child.upcoming.map((u) => (
            <li key={u._id} className="ui-item">
              <span className="ui-item-text">
                <b>{u.title}</b>
                <small>
                  {u.course?.title} · {when(u.startsAt)}
                </small>
              </span>
            </li>
          ))}
        </Panel>

        {child.invoices?.length > 0 && (
          <Panel icon="bi-receipt" title={t("fees.cardTitle")} count={child.invoices.length}>
            {child.invoices.map((inv) => (
              <li key={inv._id} className={`ui-item ui-item-wrap ${inv.overdue ? "ui-item-late" : ""}`}>
                <span className="ui-item-text">
                  <b>{inv.title}</b>
                  <small>
                    {t("fees.paid")}: <Egp n={inv.paid} /> / <Egp n={inv.due} />
                    {inv.overdue
                      ? ` · ${t("fees.lateNow", { n: inv.overdueAmount })}`
                      : inv.nextDue && ` · ${t("fees.nextDue", { n: inv.nextDue.amount, date: date(inv.nextDue.dueDate) })}`}
                  </small>
                  <PaidBar paid={inv.paid} due={inv.due} />
                </span>
                <span className="ui-item-actions">
                  <InvoiceStatus invoice={inv} />
                  <Link href={`/invoices/${inv._id}`} className="ui-btn ui-btn-soft">
                    {t("fees.open")}
                  </Link>
                </span>
              </li>
            ))}
          </Panel>
        )}

        {child.certificates.length > 0 && (
          <Panel icon="bi-patch-check" title={t("dash.certificates")} count={child.certificates.length}>
            {child.certificates.map((c) => (
              <li key={c._id} className="ui-item">
                <span className="ui-item-text">
                  <b>{c.courseTitle}</b>
                  <small className="ltr">{c.number}</small>
                </span>
                <Link href={`/certificates/${c.number}`} className="ui-btn ui-btn-soft">
                  {t("cert.view")}
                </Link>
              </li>
            ))}
          </Panel>
        )}
      </div>
      {term && (
        <p className="ui-note">
          <i className="bi bi-info-circle"></i> {t("parent.termNote", { term: term.name })}
        </p>
      )}
    </div>
  );
}

/* ---------- /parent ---------- */

export default function ParentDashboard() {
  const t = useT();
  const dispatch = useDispatch();
  const data = useSelector((state) => state.report.parentHome);
  const unreadMessages = useSelector((state) => state.notify.messages) ?? 0;
  const [picked, setPicked] = useState(0);
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchParentDashboard());
  }, [dispatch]);

  const children = data?.children ?? [];
  const index = Math.min(picked, Math.max(children.length - 1, 0));
  const child = children[index];

  return (
    <section className="ui-page pd">
      <PageTop
        eyebrow={t("parent.eyebrow")}
        title={
          <>
            {t("parent.welcome")} <span className="ui-grad">{data?.parentname ?? ""}</span>
          </>
        }
        text={t("parent.heroText")}
      >
        <Fact icon="bi-people-fill" value={data ? children.length : "—"} label={t("parent.childrenCount")} />
        {data?.term && <Fact icon="bi-calendar3" value={data.term.name} label={t("parent.currentTerm")} />}
        <Fact
          href="/messages"
          icon="bi-chat-dots-fill"
          value={t("messages.title")}
          label={`${unreadMessages} ${t("notify.unreadCount")}`}
        />
      </PageTop>

      <div className="ui-body">
        {!data ? (
          <Loader label={t("common.loading")} />
        ) : children.length === 0 ? (
          <p className="ui-empty ui-empty-box">
            <i className="bi bi-person-plus"></i> {t("parent.noChildren")}
          </p>
        ) : (
          <>
            {children.length > 1 && (
              <div className="pd-tabs" role="tablist" aria-label={t("parent.menu")}>
                {children.map((c, i) => (
                  <button
                    key={c.student._id}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    className={`pd-tab ${i === index ? "pd-tab-on" : ""}`}
                    onClick={() => setPicked(i)}
                  >
                    <span className="pd-tab-avatar">
                      {realPhoto(c.student.profilePhoto?.url) ? (
                        <img src={c.student.profilePhoto.url} alt="" />
                      ) : (
                        <span aria-hidden="true">{initials(c.student.studentname)}</span>
                      )}
                      {alertsOf(c).length > 0 && (
                        <span className="pd-tab-dot" title={t("parent.needsAttention")}>
                          <i className="bi bi-exclamation"></i>
                        </span>
                      )}
                    </span>
                    <span className="pd-tab-text">
                      <b>{c.student.studentname}</b>
                      <small>
                        <i className="bi bi-mortarboard"></i> {c.className ?? "—"}
                      </small>
                    </span>
                    <i className={`bi ${i === index ? "bi-check-circle-fill" : "bi-circle"} pd-tab-check`} aria-hidden="true"></i>
                  </button>
                ))}
              </div>
            )}
            <Child key={child.student._id} child={child} term={data.term} />
          </>
        )}
      </div>
    </section>
  );
}
