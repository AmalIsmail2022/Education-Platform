"use client";
import { useEffect, useState } from "react";
import { coverOf } from "@/lib/covers";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import { PriceBadge } from "@/components/courses/CourseCard";
import { EditCourseForm } from "./CourseForm";
import { confirmAction, confirmDelete } from "@/utils/swal";
import { buyCourse } from "@/redux/apiCalls/walletApicalls";
import CourseSessions from "@/views/schedule/CourseSessions";
import { CertificateBox, CourseQuizzes } from "@/views/quiz/CourseQuizzes";
import CourseAnnouncements from "@/views/messages/CourseAnnouncements";
import { useDates, useT, usePick } from "@/i18n";
import Loader from "@/components/loader/Loader";
import {
  deleteCourse,
  fetchCourse,
  toggleEnroll,
  updateCourseCover,
} from "@/redux/apiCalls/courseApicalls";

export const typeIcon = { video: "bi-play-circle", audio: "bi-music-note-beamed", pdf: "bi-file-earmark-pdf" };

// join / leave / "open through your class" / log in first / buy
function JoinBox({ course }) {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const { student } = useSelector((state) => state.authstudent);
  const { user } = useSelector((state) => state.auth);
  const { access } = course;

  if (user) return null; // teachers and admin don't join courses
  if (!student) {
    return (
      <Link href="/studentlogin" className="courses-button">
        {t("course.loginToJoin")}
      </Link>
    );
  }
  if (access.viaClass && !access.enrolled) {
    return <p className="course-note">{t("course.throughClass", { name: course.classGroup?.name ?? "" })}</p>;
  }
  const renew = () => dispatch(buyCourse(course._id));
  // a bought course with a time limit that ended: renew to open it again
  if (access.expired) {
    return (
      <div className="course-actions">
        <p className="course-note">
          <i className="bi bi-hourglass-bottom"></i> {t("course.accessEnded", { date: date(access.expiresAt) })}
        </p>
        <BuyButton price={course.price} buy={renew} label="course.renew" />
      </div>
    );
  }
  if (access.enrolled && access.expiresAt) {
    return (
      <div className="course-actions">
        <p className="course-note">
          <i className="bi bi-check-circle-fill"></i> {t("course.openUntil", { date: date(access.expiresAt) })}
        </p>
        {access.renewable && course.price > 0 && <BuyButton price={course.price} buy={renew} label="course.renew" />}
      </div>
    );
  }
  if (access.enrolled) {
    const leave = () =>
      confirmDelete(t("course.leaveText"), t("course.leaveTitle")).then((isOk) => {
        if (isOk) dispatch(toggleEnroll(course._id));
      });
    return (
      <div className="course-actions">
        <p className="course-note">
          <i className="bi bi-check-circle-fill"></i> {t("course.youAreIn")}
        </p>
        <button className="courses-button secondary" onClick={leave}>
          {t("course.leave")}
        </button>
      </div>
    );
  }
  if (course.price > 0) {
    return (
      <div className="course-actions">
        <BuyButton price={course.price} buy={() => dispatch(buyCourse(course._id))} />
        {course.accessDays > 0 && <p className="course-note">{t("course.accessFor", { n: course.accessDays })}</p>}
      </div>
    );
  }
  return (
    <button className="courses-button" onClick={() => dispatch(toggleEnroll(course._id))}>
      {t("course.join")}
    </button>
  );
}

// "Buy for 150 EGP": asks first; when the wallet is short, offers to recharge it
export function BuyButton({ price, buy, label = "buy.course" }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const click = () =>
    confirmAction(t("buy.confirm", { n: price }), t("buy.yes")).then(async (ok) => {
      if (!ok) return;
      setBusy(true);
      const result = await buy();
      setBusy(false);
      if (result?.missing) {
        const go = await confirmAction(
          t("buy.short", { balance: result.balance, missing: result.missing }),
          t("buy.recharge"),
          t("buy.shortTitle")
        );
        if (go) router.push("/wallet");
      }
    });
  return (
    <button className="courses-button" onClick={click} disabled={busy}>
      <i className="bi bi-cart-check"></i> {t(label, { n: price })}
    </button>
  );
}

// add lecture, edit, change cover, delete (the course's teacher and admin)
function TeacherTools({ course, onEdit }) {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();

  const changeCover = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("cover", file);
    dispatch(updateCourseCover(course._id, formData));
  };
  const remove = () =>
    confirmDelete(t("course.deleteText")).then(async (isOk) => {
      if (isOk && (await dispatch(deleteCourse(course._id)))) router.push("/courses");
    });

  return (
    <div className="course-actions">
      <Link href={`/create-post?course=${course._id}`} className="courses-button">
        <i className="bi bi-plus-lg"></i> {t("course.addLecture")}
      </Link>
      <button className="courses-button secondary" onClick={onEdit}>
        {t("course.edit")}
      </button>
      <label className="courses-button secondary">
        {t("course.changeCover")}
        <input type="file" accept="image/*" hidden onChange={changeCover} />
      </label>
      <button className="courses-button danger" onClick={remove}>
        {t("course.delete")}
      </button>
    </div>
  );
}

function LectureRow({ lesson, number, canView, bought, done, waitsFor }) {
  const t = useT();
  const { date } = useDates();
  const open = (canView || lesson.isFreePreview || bought) && !waitsFor;
  return (
    <li>
      <Link href={`/posts/details/${lesson._id}`} className="course-lecture">
        <span className={`course-lecture-number ${done ? "done" : ""}`}>{done ? <i className="bi bi-check-lg"></i> : number}</span>
        <i className={`bi ${typeIcon[lesson.type] ?? typeIcon.video} course-lecture-icon`}></i>
        <span className="course-lecture-title">{lesson.title}</span>
        <span className="course-lecture-badges">
          {lesson.isFreePreview && <span className="course-badge green">{t("course.freePreview")}</span>}
          {lesson.assignment?.instructions && (
            <span className="course-badge yellow">
              {lesson.assignment.dueDate
                ? t("course.homeworkDue", { date: date(lesson.assignment.dueDate) })
                : t("course.homework")}
            </span>
          )}
          {waitsFor && (
            <span className="course-badge">
              <i className="bi bi-signpost-split"></i> {t("progress.after", { title: waitsFor.title })}
            </span>
          )}
          {bought && (
            <span className="course-badge green">
              <i className="bi bi-bag-check"></i> {t("buy.bought")}
            </span>
          )}
          {!open && lesson.price > 0 && (
            <span className="course-badge yellow ltr">{t("wallet.egp", { n: lesson.price })}</span>
          )}
          {!open && !waitsFor && (
            <span className="course-badge">
              <i className="bi bi-lock-fill"></i> {t("course.locked")}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

export default function CoursePage() {
  const dispatch = useDispatch();
  const t = useT();
  const pick = usePick();
  const { id } = useParams();
  const { course: loaded } = useSelector((state) => state.course);
  const ready = useSelector((state) => state.auth.ready && state.authstudent.ready);
  const [editing, setEditing] = useState(false);

  // wait for the saved login so the request carries the token (access, enrolled)
  useEffect(() => {
    if (ready) dispatch(fetchCourse(id));
    window.scrollTo(0, 0);
  }, [dispatch, id, ready]);

  const course = loaded?._id === id ? loaded : null;
  if (!course) return <Loader page />;
  const { access } = course;

  return (
    <section className="courses-page">
      <div className="course-hero">
        <div className="course-cover course-hero-cover">
          <img src={coverOf(course)} alt="" />
        </div>
        <div className="course-hero-info">
          <div className="course-badges static">
            <PriceBadge price={course.price} />
            <span className="course-badge">{pick(course, "category")}</span>
          </div>
          <h1 className="course-hero-title">{pick(course, "title")}</h1>
          <p>
            {t("courses.by", { name: "" })}
            <Link href={`/profile/${course.teacher?._id}`} className="course-teacher-link">
              {course.teacher?.username}
            </Link>
          </p>
          <p className="course-hero-description">{pick(course, "description")}</p>
          {course.classGroup && (access.canManage || access.viaClass) && (
            <p className="course-note">
              {t("course.classLabel")} {course.classGroup.name}
              {course.classGroup.term ? ` · ${course.classGroup.term.name}` : ""}
            </p>
          )}
          {access.canManage && <p className="course-note">{t("course.studentsCount", { n: course.studentsCount })}</p>}
          <JoinBox course={course} />
          {access.canView && !access.canManage && course.teacher?._id && (
            <div className="course-actions">
              <Link href={`/messages?to=user:${course.teacher._id}`} className="courses-button secondary">
                <i className="bi bi-chat-dots"></i> {t("messages.askTeacher")}
              </Link>
            </div>
          )}
          {access.canEdit && <TeacherTools course={course} onEdit={() => setEditing(true)} />}
        </div>
      </div>

      {course.progress && (access.canView || course.progress.completed > 0) && (
        <div className="course-progress">
          <span>{t("progress.yours", { done: course.progress.completed, total: course.progress.total })}</span>
          <span className="progress-bar">
            <span style={{ width: `${course.progress.percent}%` }}></span>
          </span>
          <b className="ltr">{course.progress.percent}%</b>
        </div>
      )}
      {course.sequential && <p className="course-note">{t("progress.sequentialNote")}</p>}
      <CourseAnnouncements course={course} />
      {access.canManage && (
        <div className="course-actions" style={{ marginBottom: 12 }}>
          <Link href={`/courses/${course._id}/grades`} className="courses-button secondary">
            <i className="bi bi-journal-text"></i> {t("grades.gradebook")}
          </Link>
        </div>
      )}
      <h2 className="course-section-title">{t("course.lecturesTitle")}</h2>
      {course.lessons.length === 0 ? (
        <p className="courses-empty">{t("course.noLectures")}</p>
      ) : (
        <ol className="course-lectures">
          {course.lessons.map((lesson, i) => (
            <LectureRow
              key={lesson._id}
              lesson={lesson}
              number={i + 1}
              canView={access.canView}
              bought={course.purchasedLessons?.includes(lesson._id)}
              done={course.completedLessons?.includes(lesson._id)}
              waitsFor={course.sequenceLocks?.[lesson._id]}
            />
          ))}
        </ol>
      )}

      <CourseQuizzes courseId={course._id} />
      <CertificateBox course={course} />
      <CourseSessions courseId={course._id} />

      {editing && <EditCourseForm course={course} close={() => setEditing(false)} />}
    </section>
  );
}
