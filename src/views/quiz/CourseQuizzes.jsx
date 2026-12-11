"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "./quiz.css";
import { useT } from "@/i18n";
import { useSchedule } from "@/views/schedule/parts";
import { fetchCourseQuizzes, getCertificate } from "@/redux/apiCalls/quizApicalls";

// a student's score / pass on one quiz
export function QuizStatus({ mine }) {
  const t = useT();
  if (!mine) return null;
  if (mine.passed) return <span className="course-badge green ltr">✔ {mine.best}%</span>;
  if (mine.open) return <span className="course-badge yellow">{t("quiz.inProgress")}</span>;
  if (mine.best !== null) return <span className="course-badge red ltr">{mine.best}%</span>;
  return <span className="course-badge">{t("quiz.notTaken")}</span>;
}

// "Quizzes & exams" on the course page
export function CourseQuizzes({ courseId }) {
  const t = useT();
  const dispatch = useDispatch();
  const { when } = useSchedule();
  const data = useSelector((state) => state.quiz.courseQuizzes);
  useEffect(() => {
    dispatch(fetchCourseQuizzes(courseId));
  }, [dispatch, courseId]);
  if (!data || data.courseId !== courseId || data.hidden) return null;
  if (!data.quizzes.length && !data.canEdit) return null;

  return (
    <div className="schedule-box" style={{ marginTop: 20 }}>
      <h2>
        <i className="bi bi-patch-question"></i> {t("quiz.sectionTitle")}
        {data.canEdit && (
          <Link href={`/quizzes/new?course=${courseId}`} className="courses-button secondary dash-action">
            <i className="bi bi-plus-lg"></i> {t("quiz.newExam")}
          </Link>
        )}
      </h2>
      {data.quizzes.length === 0 ? (
        <p>{t("quiz.noneYet")}</p>
      ) : (
        <ul className="session-list">
          {data.quizzes.map((q) => (
            <li key={q._id} className="session-item">
              <span className="session-title">
                <Link href={`/quizzes/${q._id}`}>
                  <b>{q.title}</b>
                </Link>{" "}
                <span className="course-badge">{t(q.kind === "exam" ? "quiz.kindExam" : "quiz.kindQuiz")}</span>
                {!q.published && <span className="course-badge yellow">{t("quiz.isDraft")}</span>}
                <br />
                <small>
                  {q.lesson?.title && `${q.lesson.title} · `}
                  {t("quiz.rulesQuestions", { n: q.questionsCount })}
                  {q.timeLimitMinutes > 0 && ` · ${t("quiz.rulesTime", { n: q.timeLimitMinutes })}`}
                  {q.closesAt && ` · ${t("quiz.closes", { date: when(q.closesAt) })}`}
                </small>
              </span>
              <QuizStatus mine={q.mine} />
              <Link href={`/quizzes/${q._id}`} className="courses-button secondary">
                {t("lecture.view")}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// the course's certificate: what is left, or the button / link
export function CertificateBox({ course }) {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { completion, certificate } = course;
  if (!completion || !course.access?.canView) return null;
  const open = (number) => router.push(`/certificates/${number}`);
  const get = async () => {
    setBusy(true);
    const made = await dispatch(getCertificate(course._id));
    setBusy(false);
    if (made) open(made.number);
  };
  return (
    <div className={`schedule-box certificate-box ${completion.complete ? "ready" : ""}`}>
      <h2>
        <i className="bi bi-award"></i> {t("cert.title")}
      </h2>
      {certificate ? (
        <button className="courses-button" onClick={() => open(certificate.number)}>
          <i className="bi bi-award-fill"></i> {t("cert.view")}
        </button>
      ) : completion.complete ? (
        <button className="courses-button" onClick={get} disabled={busy}>
          <i className="bi bi-award-fill"></i> {t("cert.get")}
        </button>
      ) : (
        <p>
          {t("cert.left", {
            lectures: completion.lectures.done,
            totalLectures: completion.lectures.total,
            quizzes: completion.quizzes.passed,
            totalQuizzes: completion.quizzes.total,
          })}
        </p>
      )}
    </div>
  );
}

// the quizzes of one lecture, on the lecture page
export function LectureQuizzes({ lecture }) {
  const t = useT();
  const quizzes = lecture.quizzes ?? [];
  const canEdit = lecture.access?.canEdit;
  if (!quizzes.length && !canEdit) return null;
  return (
    <div className="lecture-box">
      <h3>
        <i className="bi bi-patch-question"></i> {t("quiz.lectureQuiz")}
      </h3>
      <ul className="lecture-files">
        {quizzes.map((q) => (
          <li key={q._id}>
            <span className="lecture-file-title">
              {q.title} {!q.published && <span className="course-badge yellow">{t("quiz.isDraft")}</span>}
            </span>
            {q.passed !== undefined && (q.passed ? <span className="course-badge green">{t("quiz.passedShort")}</span> : <span className="course-badge">{t("quiz.notPassed")}</span>)}
            <Link href={`/quizzes/${q._id}`} className="courses-button">
              {t(canEdit ? "lecture.view" : q.passed ? "quiz.review" : "quiz.start")}
            </Link>
          </li>
        ))}
      </ul>
      {canEdit && (
        <Link href={`/quizzes/new?course=${lecture.course?._id}&lesson=${lecture._id}`} className="courses-button secondary">
          <i className="bi bi-plus-lg"></i> {t("quiz.addToLecture")}
        </Link>
      )}
    </div>
  );
}
