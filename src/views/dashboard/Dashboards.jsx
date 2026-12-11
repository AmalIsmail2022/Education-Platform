"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import "@/views/schedule/schedule.css";
import "./dashboard.css";
import "@/views/report/parent.css";
import "./student.css";
import { useDates, usePick, useT } from "@/i18n";
import { coverOf } from "@/lib/covers";
import Loader from "@/components/loader/Loader";
import { Fact, PageTop, Panel, Ring, Stat } from "@/components/ui-page/UiPage";
import { useSchedule } from "@/views/schedule/parts";
import { fetchGradebook, fetchStudentDashboard, fetchTeacherDashboard } from "@/redux/apiCalls/dashboardApicalls";
import { saveReportComment } from "@/redux/apiCalls/reportApicalls";

/* ---------- /dashboard (student) ---------- */

// a course the student is in: cover, progress, next lesson, continue
function StudentCourseCard({ course }) {
  const t = useT();
  const pick = usePick();
  return (
    <article className="pd-course">
      <Link href={`/courses/${course._id}`} className="pd-course-cover" tabIndex={-1} aria-hidden="true">
        <img src={coverOf(course)} alt="" loading="lazy" />
        <span className="pd-course-pct ltr">{course.progress.percent}%</span>
      </Link>
      <div className="pd-course-body">
        <h4>
          <Link href={`/courses/${course._id}`} className="sd-course-link">
            {pick(course, "title")}
          </Link>
        </h4>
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
          {course.next ? (
            <Link href={`/posts/details/${course.next._id}`} className="ui-btn ui-btn-primary sd-continue">
              <i className="bi bi-play-fill"></i> {t("dash.continue")}
            </Link>
          ) : course.progress.total > 0 ? (
            <span className="course-badge green">{t("dash.allDone")}</span>
          ) : (
            <span></span>
          )}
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

export function StudentDashboard() {
  const t = useT();
  const { date } = useDates();
  const { when } = useSchedule();
  const dispatch = useDispatch();
  const data = useSelector((state) => state.dashboard.student);
  const { student } = useSelector((state) => state.authstudent);
  const unreadMessages = useSelector((state) => state.notify.messages) ?? 0;
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchStudentDashboard());
  }, [dispatch]);

  // what to look at first: late fees, late homework, low attendance
  const late = data?.due.filter((d) => d.overdue).length ?? 0;
  const alerts = [];
  if (data?.fees?.overdueAmount > 0) {
    alerts.push({ tone: "red", icon: "bi-exclamation-octagon", text: t("parent.alertFees", { n: data.fees.overdueAmount }), href: "/invoices", go: t("fees.open") });
  }
  if (late > 0) alerts.push({ tone: "amber", icon: "bi-journal-x", text: t("student.alertHomework", { n: late }), href: "#due", go: t("student.show") });
  for (const c of data?.courses ?? []) {
    if (c.attendance !== null && c.attendance < 75) {
      alerts.push({ tone: "amber", icon: "bi-person-exclamation", text: t("student.alertAttendance", { n: c.attendance, course: c.title }), href: "/my-attendance", go: t("student.show") });
    }
  }

  return (
    <section className="ui-page sd">
      <PageTop
        eyebrow={t("student.eyebrow")}
        icon="bi-mortarboard"
        title={
          <>
            {t("parent.welcome")} <span className="ui-grad">{student?.studentname ?? ""}</span>
          </>
        }
        text={t("student.heroText")}
      >
        <Fact href="/my-courses" icon="bi-collection-play-fill" value={data ? data.courses.length : "—"} label={t("dash.courses")} />
        <Fact href="/wallet" icon="bi-wallet2" value={data ? t("wallet.egp", { n: data.balance }) : "—"} label={t("wallet.balance")} />
        <Fact href="/messages" icon="bi-chat-dots-fill" value={t("messages.title")} label={`${unreadMessages} ${t("notify.unreadCount")}`} />
      </PageTop>

      <div className="ui-body">
        {!data ? (
          <Loader label={t("common.loading")} />
        ) : (
          <div className="ui-in">
            <div className="ui-card">
              <div className="ui-stats">
                <Stat tone="violet" icon="bi-collection-play" value={data.courses.length} label={t("dash.courses")} />
                <Stat tone={late ? "red" : "pink"} icon="bi-journal-check" value={data.due.length} label={t("dash.due")} />
                <Stat tone="blue" icon="bi-hourglass-split" value={data.waitingGrade} label={t("dash.waitingGrade")} />
                <Stat tone="amber" icon="bi-patch-question" value={data.quizzes.length} label={t("student.quizzes")} />
                {data.fees?.open > 0 && (
                  <Stat
                    tone={data.fees.overdueAmount > 0 ? "red" : "green"}
                    icon="bi-receipt"
                    value={t("wallet.egp", { n: data.fees.remaining })}
                    label={t(data.fees.overdueAmount > 0 ? "fees.statLate" : "fees.statLeft")}
                  />
                )}
              </div>
              <div className="sd-quick">
                {student && (
                  <Link href={`/report-card/${student._id}`} className="ui-btn ui-btn-soft">
                    <i className="bi bi-file-earmark-text"></i> {t("report.menu")}
                  </Link>
                )}
                <Link href="/timetable" className="ui-btn ui-btn-soft">
                  <i className="bi bi-table"></i> {t("schedule.menuTimetable")}
                </Link>
                <Link href="/calendar" className="ui-btn ui-btn-soft">
                  <i className="bi bi-calendar3"></i> {t("schedule.menuCalendar")}
                </Link>
                <Link href="/my-attendance" className="ui-btn ui-btn-soft">
                  <i className="bi bi-check2-square"></i> {t("schedule.menuAttendance")}
                </Link>
                <Link href="/invoices" className="ui-btn ui-btn-soft">
                  <i className="bi bi-receipt"></i> {t("fees.menu")}
                </Link>
              </div>
            </div>

            <div className="ui-alerts">
              {alerts.length === 0 ? (
                <div className="ui-alert tone-green">
                  <i className="bi bi-patch-check"></i> <span>{t("student.allGood")}</span>
                </div>
              ) : (
                alerts.map((a) => (
                  <div key={a.text} className={`ui-alert tone-${a.tone}`}>
                    <i className={`bi ${a.icon}`}></i>
                    <span>{a.text}</span>
                    <Link href={a.href} className="ui-link">
                      {a.go} <i className="bi bi-arrow-left-short ui-flip"></i>
                    </Link>
                  </div>
                ))
              )}
            </div>

            <h3 className="ui-section-title">
              <span className="ui-chip">
                <i className="bi bi-collection-play"></i>
              </span>{" "}
              {t("dash.myCourses")}
              <Link href="/my-courses" className="ui-link sd-all">
                {t("student.allCourses")} <i className="bi bi-arrow-left-short ui-flip"></i>
              </Link>
            </h3>
            {data.courses.length === 0 ? (
              <p className="ui-empty ui-empty-box">
                <i className="bi bi-inbox"></i> {t("dash.noCourses")}{" "}
                <Link href="/courses" className="ui-link">
                  {t("dash.browse")}
                </Link>
              </p>
            ) : (
              <div className="pd-courses">
                {data.courses.map((c) => (
                  <StudentCourseCard key={c._id} course={c} />
                ))}
              </div>
            )}

            <div className="ui-grid">
              <Panel id="due" icon="bi-journal-check" title={t("dash.dueTitle")} count={data.due.length} empty={data.due.length === 0 && t("dash.nothingDue")}>
                {data.due.map((d) => (
                  <li key={d._id} className={`ui-item ui-item-wrap ${d.overdue ? "ui-item-late" : ""}`}>
                    <span className="ui-item-text">
                      <b>{d.title}</b>
                      <small>{d.course}</small>
                    </span>
                    <span className="ui-item-actions">
                      {d.dueDate && (
                        <span className={`course-badge ${d.overdue ? "red" : "yellow"}`}>
                          {t(d.overdue ? "dash.overdue" : "lecture.due", { date: date(d.dueDate) })}
                        </span>
                      )}
                      <Link href={`/create-student-post?lesson=${d._id}`} className="ui-btn ui-btn-soft">
                        {t("lecture.submitAnswer")}
                      </Link>
                    </span>
                  </li>
                ))}
              </Panel>

              <Panel icon="bi-patch-question" title={t("dash.quizzesTitle")} count={data.quizzes.length} empty={data.quizzes.length === 0 && t("dash.noQuizzes")}>
                {data.quizzes.map((q) => (
                  <li key={q._id} className="ui-item">
                    <span className="ui-item-text">
                      <b>{q.title}</b>
                      <small>
                        {t(q.kind === "exam" ? "quiz.kindExam" : "quiz.kindQuiz")} · {q.course}
                        {q.closesAt && ` · ${t("quiz.closes", { date: date(q.closesAt) })}`}
                      </small>
                    </span>
                    <Link href={`/quizzes/${q._id}`} className="ui-btn ui-btn-soft">
                      {t(q.started ? "quiz.continue" : "quiz.start")}
                    </Link>
                  </li>
                ))}
              </Panel>

              <Panel icon="bi-award" title={t("dash.gradesTitle")} count={data.grades.length} empty={data.grades.length === 0 && t("dash.noGrades")} emptyIcon="bi-hourglass-split">
                {data.grades.map((g) => (
                  <li key={g._id} className="ui-item">
                    <span className="ui-item-text">
                      <Link href={`/posts/student-post-details/${g._id}`} className="sd-item-link">
                        <b>{g.lesson?.title ?? g.title}</b>
                      </Link>
                      {g.feedback && <small>{g.feedback}</small>}
                    </span>
                    <span className="ui-score ltr">
                      {g.score} / {g.maxScore}
                    </span>
                  </li>
                ))}
              </Panel>

              <Panel
                icon="bi-calendar-event"
                title={t("dash.nextSessions")}
                count={data.upcoming.length}
                empty={data.upcoming.length === 0 && t("schedule.noUpcoming")}
                emptyIcon="bi-calendar2-x"
              >
                {data.upcoming.map((u) => (
                  <li key={u._id} className="ui-item">
                    <span className="ui-item-text">
                      <b>{u.title}</b>
                      <small>
                        {u.course?.title} · {when(u.startsAt)}
                        {u.room && ` · ${u.room}`}
                      </small>
                    </span>
                    {u.course?._id && (
                      <Link href={`/courses/${u.course._id}`} className="ui-btn ui-btn-soft">
                        {t("lecture.view")}
                      </Link>
                    )}
                  </li>
                ))}
              </Panel>

              {data.certificates.length > 0 && (
                <Panel icon="bi-patch-check" title={t("dash.certificates")} count={data.certificates.length}>
                  {data.certificates.map((c) => (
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
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- /teacher-dashboard ---------- */

// a course the teacher gives: cover, students, lectures, average progress, shortcuts
function TeacherCourseCard({ course, canPublish }) {
  const t = useT();
  const pick = usePick();
  return (
    <article className="pd-course">
      <Link href={`/courses/${course._id}`} className="pd-course-cover" tabIndex={-1} aria-hidden="true">
        <img src={coverOf(course)} alt="" loading="lazy" />
        <span className="pd-course-pct ltr">{course.averageProgress}%</span>
        {course.toGrade > 0 && (
          <span className="td-cover-badge">
            <i className="bi bi-inbox-fill"></i> {t("teacher.toGradeN", { n: course.toGrade })}
          </span>
        )}
      </Link>
      <div className="pd-course-body">
        <h4>
          <Link href={`/courses/${course._id}`} className="sd-course-link">
            {pick(course, "title")}
          </Link>
        </h4>
        <div className="td-meta">
          <span>
            <i className="bi bi-people"></i> {t("teacher.studentsN", { n: course.students })}
          </span>
          <span>
            <i className="bi bi-play-btn"></i> {t("teacher.lecturesN", { n: course.lectures })}
          </span>
        </div>
        <div className="ui-bar" role="progressbar" aria-valuenow={course.averageProgress} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${course.averageProgress}%` }}></span>
        </div>
        <small className="ui-muted">{t("dash.avgProgress")}</small>
        <div className="pd-course-foot td-foot">
          <Link href={`/courses/${course._id}/grades`} className="ui-btn ui-btn-soft">
            <i className="bi bi-journal-text"></i> {t("grades.gradebook")}
          </Link>
          <Link href={`/courses/${course._id}/attendance`} className="ui-btn ui-btn-ghost">
            <i className="bi bi-person-check"></i> {t("teacher.attendance")}
          </Link>
          {canPublish && (
            <Link
              href={`/create-post?course=${course._id}`}
              className="ui-icon-btn td-add"
              title={t("header.newLecture")}
              aria-label={t("header.newLecture")}
            >
              <i className="bi bi-plus-lg"></i>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function TeacherDashboard() {
  const t = useT();
  const { date } = useDates();
  const { when } = useSchedule();
  const dispatch = useDispatch();
  const data = useSelector((state) => state.dashboard.teacher);
  const { user } = useSelector((state) => state.auth);
  const unreadMessages = useSelector((state) => state.notify.messages) ?? 0;
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchTeacherDashboard());
  }, [dispatch]);

  const canPublish = !!user && user.role !== "assistant";
  const students = data?.courses.reduce((n, c) => n + c.students, 0) ?? 0;
  const lateAnswers = data?.toGrade.filter((a) => a.late).length ?? 0;
  const alerts = [];
  if (data?.toGrade.length) {
    alerts.push({ tone: "amber", icon: "bi-inbox", text: t("teacher.alertGrade", { n: data.toGrade.length }), href: "#to-grade" });
  }
  if (data?.lowAttendance.length) {
    alerts.push({
      tone: "red",
      icon: "bi-person-exclamation",
      text: t("teacher.alertAttendance", { n: data.lowAttendance.length }),
      href: "#attendance",
    });
  }

  return (
    <section className="ui-page sd td">
      <PageTop
        eyebrow={t(user?.role === "assistant" ? "teacher.eyebrowAssistant" : "teacher.eyebrow")}
        icon="bi-person-video3"
        title={
          <>
            {t("parent.welcome")} <span className="ui-grad">{user?.username ?? ""}</span>
          </>
        }
        text={t("teacher.heroText")}
      >
        <Fact
          href={user ? `/profile/${user._id}` : "/"}
          icon="bi-collection-play-fill"
          value={data ? data.courses.length : "—"}
          label={t("dash.courses")}
        />
        <Fact href="#to-grade" icon="bi-inbox-fill" value={data ? data.toGrade.length : "—"} label={t("dash.toGrade")} actionIcon="bi-arrow-down" />
        <Fact href="/messages" icon="bi-chat-dots-fill" value={t("messages.title")} label={`${unreadMessages} ${t("notify.unreadCount")}`} />
      </PageTop>

      <div className="ui-body">
        {!data ? (
          <Loader label={t("common.loading")} />
        ) : (
          <div className="ui-in">
            <div className="ui-card">
              <div className="ui-stats">
                <Stat tone="violet" icon="bi-collection-play" value={data.courses.length} label={t("dash.courses")} />
                <Stat tone="blue" icon="bi-people" value={students} label={t("teacher.students")} />
                <Stat tone={data.toGrade.length ? "amber" : "green"} icon="bi-inbox" value={data.toGrade.length} label={t("dash.toGrade")} />
                <Stat
                  tone={data.lowAttendance.length ? "red" : "green"}
                  icon="bi-person-exclamation"
                  value={data.lowAttendance.length}
                  label={t("dash.lowAttendance")}
                />
                {data.sales && <Stat tone="pink" icon="bi-cash-coin" value={t("wallet.egp", { n: data.sales.last30Days })} label={t("dash.sales30")} />}
              </div>
              <div className="sd-quick">
                {canPublish && (
                  <>
                    <Link href="/create-course" className="ui-btn ui-btn-primary">
                      <i className="bi bi-plus-circle"></i> {t("header.newCourse")}
                    </Link>
                    <Link href="/create-post" className="ui-btn ui-btn-soft">
                      <i className="bi bi-camera-video"></i> {t("header.newLecture")}
                    </Link>
                  </>
                )}
                <Link href="/timetable" className="ui-btn ui-btn-soft">
                  <i className="bi bi-table"></i> {t("schedule.menuTimetable")}
                </Link>
                <Link href="/calendar" className="ui-btn ui-btn-soft">
                  <i className="bi bi-calendar3"></i> {t("schedule.menuCalendar")}
                </Link>
                {user && (
                  <Link href={`/profile/${user._id}`} className="ui-btn ui-btn-soft">
                    <i className="bi bi-person"></i> {t("header.profile")}
                  </Link>
                )}
              </div>
            </div>

            <div className="ui-alerts">
              {alerts.length === 0 ? (
                <div className="ui-alert tone-green">
                  <i className="bi bi-patch-check"></i> <span>{t("teacher.allGood")}</span>
                </div>
              ) : (
                alerts.map((a) => (
                  <div key={a.text} className={`ui-alert tone-${a.tone}`}>
                    <i className={`bi ${a.icon}`}></i>
                    <span>{a.text}</span>
                    <a href={a.href} className="ui-link">
                      {t("student.show")} <i className="bi bi-arrow-left-short ui-flip"></i>
                    </a>
                  </div>
                ))
              )}
            </div>

            <h3 className="ui-section-title">
              <span className="ui-chip">
                <i className="bi bi-collection-play"></i>
              </span>{" "}
              {t("dash.myCourses")}
              {user && (
                <Link href={`/profile/${user._id}`} className="ui-link sd-all">
                  {t("teacher.allCourses")} <i className="bi bi-arrow-left-short ui-flip"></i>
                </Link>
              )}
            </h3>
            {data.courses.length === 0 ? (
              <p className="ui-empty ui-empty-box">
                <i className="bi bi-inbox"></i> {t("dash.noTeacherCourses")}{" "}
                {canPublish && (
                  <Link href="/create-course" className="ui-link">
                    {t("header.newCourse")}
                  </Link>
                )}
              </p>
            ) : (
              <div className="pd-courses">
                {data.courses.map((c) => (
                  <TeacherCourseCard key={c._id} course={c} canPublish={canPublish} />
                ))}
              </div>
            )}

            <div className="ui-grid">
              <Panel
                id="to-grade"
                icon="bi-inbox"
                title={t("dash.toGradeTitle")}
                count={data.toGrade.length}
                empty={data.toGrade.length === 0 && t("dash.nothingToGrade")}
                action={lateAnswers > 0 && <span className="course-badge red">{t("teacher.lateN", { n: lateAnswers })}</span>}
              >
                {data.toGrade.map((a) => (
                  <li key={a._id} className={`ui-item ${a.late ? "ui-item-late" : ""}`}>
                    {a.student?.profilePhoto?.url ? (
                      <img className="td-avatar" src={a.student.profilePhoto.url} alt="" loading="lazy" />
                    ) : (
                      <span className="td-avatar td-avatar-empty" aria-hidden="true">
                        <i className="bi bi-person"></i>
                      </span>
                    )}
                    <span className="ui-item-text">
                      <b>{a.student?.studentname}</b>
                      <small>
                        {a.lesson.title} · {a.course?.title} · {date(a.createdAt)}
                        {a.late && ` · ${t("dash.late")}`}
                      </small>
                    </span>
                    <Link href={`/posts/student-post-details/${a._id}`} className="ui-btn ui-btn-soft">
                      <i className="bi bi-pencil"></i> {t("dash.grade")}
                    </Link>
                  </li>
                ))}
              </Panel>

              <Panel
                id="attendance"
                icon="bi-person-exclamation"
                title={t("dash.lowAttendanceTitle")}
                count={data.lowAttendance.length}
                empty={data.lowAttendance.length === 0 && t("dash.attendanceFine")}
              >
                {data.lowAttendance.map((x) => (
                  <li key={`${x.student._id}-${x.course._id}`} className="ui-item">
                    <Ring value={x.percent} tone={x.percent < 50 ? "red" : "amber"} />
                    <span className="ui-item-text">
                      <Link href={`/studentprofile/${x.student._id}`} className="sd-item-link">
                        <b>{x.student.studentname}</b>
                      </Link>
                      <small>
                        {x.course.title} · {t("dash.absences", { n: x.absent })}
                      </small>
                    </span>
                    <Link href={`/courses/${x.course._id}/attendance`} className="ui-btn ui-btn-soft">
                      {t("lecture.view")}
                    </Link>
                  </li>
                ))}
              </Panel>

              <Panel
                icon="bi-calendar-event"
                title={t("dash.nextSessions")}
                count={data.upcoming.length}
                empty={data.upcoming.length === 0 && t("schedule.noUpcoming")}
                emptyIcon="bi-calendar2-x"
                action={
                  <Link href="/timetable" className="ui-link">
                    {t("schedule.menuTimetable")}
                  </Link>
                }
              >
                {data.upcoming.map((s) => (
                  <li key={s._id} className="ui-item">
                    <span className="td-avatar td-clock" aria-hidden="true">
                      <i className="bi bi-clock"></i>
                    </span>
                    <span className="ui-item-text">
                      <b>{s.title}</b>
                      <small>
                        {s.course?.title} · {when(s.startsAt)}
                        {s.room && ` · ${s.room}`}
                      </small>
                    </span>
                    <Link href={`/sessions/${s._id}`} className="ui-btn ui-btn-soft">
                      <i className="bi bi-list-check"></i> {t("teacher.attendance")}
                    </Link>
                  </li>
                ))}
              </Panel>

              {data.sales && (
                <Panel icon="bi-cash-coin" title={t("dash.salesTitle")} count={data.sales.count}>
                  <li className="td-sales-sum">
                    <span>
                      <small>{t("teacher.salesAll")}</small>
                      <b className="ltr">{t("wallet.egp", { n: data.sales.total })}</b>
                    </span>
                    <span>
                      <small>{t("dash.sales30")}</small>
                      <b className="ltr">{t("wallet.egp", { n: data.sales.last30Days })}</b>
                    </span>
                  </li>
                  {data.sales.byCourse.length === 0 && (
                    <li className="ui-empty">
                      <i className="bi bi-bag"></i> {t("teacher.noSales")}
                    </li>
                  )}
                  {data.sales.byCourse.map((c) => (
                    <li key={c._id} className="ui-item">
                      <span className="ui-item-text">
                        <b>{c.title}</b>
                        <small>{t("dash.salesTotal", { n: c.count })}</small>
                      </span>
                      <span className="ui-score ltr">{t("wallet.egp", { n: c.total })}</span>
                    </li>
                  ))}
                </Panel>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- /courses/[id]/grades ---------- */

// the teacher's note on the student's report card for the current term
function NoteCell({ studentId, courseId, termId, initial }) {
  const t = useT();
  const dispatch = useDispatch();
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [editing, setEditing] = useState(false);

  const save = async () => {
    const ok = await dispatch(saveReportComment(studentId, { term: termId, course: courseId, text: text.trim() }));
    if (ok) {
      setSaved(text.trim());
      setEditing(false);
    }
  };
  const cancel = () => {
    setText(saved);
    setEditing(false);
  };

  if (editing) {
    return (
      <td className="gradebook-note">
        <textarea className="ui-form-input" value={text} onChange={(e) => setText(e.target.value)} rows="2" maxLength={1000} autoFocus />
        <span className="gb-note-actions">
          <button type="button" className="ui-btn ui-btn-primary gb-small" onClick={save}>
            <i className="bi bi-check2"></i> {t("report.saveNote")}
          </button>
          <button type="button" className="ui-btn ui-btn-ghost gb-small" onClick={cancel}>
            {t("common.cancel")}
          </button>
        </span>
      </td>
    );
  }
  return (
    <td className="gradebook-note">
      {saved && <span title={saved}>{saved.length > 40 ? saved.slice(0, 40) + "…" : saved}</span>}{" "}
      <button className="report-note-btn" onClick={() => setEditing(true)} title={t(saved ? "report.editNote" : "report.writeNote")}>
        <i className="bi bi-pencil"></i>
        {!saved && ` ${t("report.writeNote")}`}
      </button>
    </td>
  );
}

// a small progress bar with its number (gradebook rows)
function Progress({ percent }) {
  return (
    <span className="gb-progress">
      <span className="ui-bar">
        <span style={{ width: `${percent}%` }}></span>
      </span>
      <b className="ltr">{percent}%</b>
    </span>
  );
}

export function Gradebook() {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const { id } = useParams();
  const data = useSelector((state) => state.dashboard.gradebook);
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchGradebook(id));
  }, [dispatch, id]);
  const ready = data?.course?._id === id;
  const toGrade = ready ? data.rows.reduce((n, r) => n + r.cells.filter((c) => c && c.score === null).length, 0) : 0;
  const averages = ready ? data.rows.map((r) => r.average).filter((a) => a !== null) : [];
  const classAverage = averages.length ? Math.round(averages.reduce((s, a) => s + a, 0) / averages.length) : null;

  return (
    <section className="ui-page gb">
      <PageTop
        eyebrow={ready ? data.course.title : t("grades.gradebook")}
        icon="bi-journal-text"
        title={t("grades.gradebook")}
        text={t("teacher.gradebookText")}
        back={{ href: `/courses/${id}`, label: ready ? data.course.title : t("lecture.back") }}
      >
        {ready && (
          <>
            <Fact icon="bi-people-fill" value={data.rows.length} label={t("teacher.students")} />
            <Fact icon="bi-inbox-fill" value={toGrade} label={t("dash.toGrade")} />
            <Fact href={`/courses/${id}/attendance`} icon="bi-person-check-fill" value={t("teacher.attendance")} label={data.course.title} />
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
                <Stat tone="violet" icon="bi-journal-check" value={data.homework.length} label={t("teacher.homework")} />
                <Stat tone="blue" icon="bi-patch-question" value={(data.quizzes ?? []).length} label={t("student.quizzes")} />
                <Stat tone={toGrade ? "amber" : "green"} icon="bi-inbox" value={toGrade} label={t("dash.toGrade")} />
                <Stat
                  tone="pink"
                  ring
                  ringValue={classAverage}
                  value={classAverage === null ? "—" : `${classAverage}%`}
                  label={t("teacher.classAverage")}
                />
              </div>
            </div>

            <Panel
              icon="bi-table"
              title={t("grades.gradebook")}
              count={data.rows.length}
              list={false}
              empty={data.rows.length === 0 && t("schedule.noStudents")}
              emptyIcon="bi-people"
            >
              <div className="table-scroll">
                <table className="attendance-table gradebook">
                  <thead>
                    <tr>
                      <th>{t("col.student")}</th>
                      <th>{t("dash.progress")}</th>
                      {data.homework.map((h) => (
                        <th key={h._id} title={h.dueDate ? t("lecture.due", { date: date(h.dueDate) }) : ""}>
                          <Link href={`/posts/details/${h._id}`}>{h.title}</Link>
                          <small className="ltr">/ {h.maxScore}</small>
                        </th>
                      ))}
                      {(data.quizzes ?? []).map((q) => (
                        <th key={q._id}>
                          <Link href={`/quizzes/${q._id}`}>{q.title}</Link>
                          <small>{t("quiz.best")}</small>
                        </th>
                      ))}
                      <th>{t("grades.average")}</th>
                      {data.term && (
                        <th>
                          {t("report.teacherNote")}
                          <small>{data.term.name}</small>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row) => (
                      <tr key={row.student._id}>
                        <td>
                          <Link href={`/studentprofile/${row.student._id}`} className="gb-student">
                            {row.student.studentname}
                          </Link>
                        </td>
                        <td>
                          <Progress percent={row.progress} />
                        </td>
                        {row.cells.map((c, i) => (
                          <td key={data.homework[i]._id}>
                            {!c ? (
                              <span className="grade-missing">—</span>
                            ) : (
                              <Link
                                href={`/posts/student-post-details/${c.answer}`}
                                className={c.score === null ? "grade-pending" : "grade-done"}
                              >
                                {c.score === null ? t("grades.toGrade") : c.score}
                                {c.late && <small> · {t("dash.late")}</small>}
                              </Link>
                            )}
                          </td>
                        ))}
                        {(row.quizCells ?? []).map((c, i) => (
                          <td key={data.quizzes[i]._id}>
                            {!c ? (
                              <span className="grade-missing">—</span>
                            ) : (
                              <span className={`${c.passed ? "grade-done" : "grade-pending"} ltr`}>{c.best}%</span>
                            )}
                          </td>
                        ))}
                        <td>
                          {row.average === null ? <span className="grade-missing">—</span> : <b className="gb-average ltr">{row.average}%</b>}
                        </td>
                        {data.term && (
                          <NoteCell
                            key={`${row.student._id}-${row.comment}`}
                            studentId={row.student._id}
                            courseId={id}
                            termId={data.term._id}
                            initial={row.comment}
                          />
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <p className="ui-note">
              <i className="bi bi-info-circle"></i>
              <span>
                {t("grades.legend")}
                <br />
                {t("report.weights", { hw: data.course.gradeWeights.assignments, q: data.course.gradeWeights.quizzes })} ·{" "}
                {t("report.gradebookHint")}
              </span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

// the gradebook page reads the course id itself (useParams)
export default Gradebook;
