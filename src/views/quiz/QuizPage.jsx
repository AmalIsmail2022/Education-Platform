"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import "@/views/schedule/schedule.css";
import "./quiz.css";
import { useDates, useT } from "@/i18n";
import { confirmAction, confirmDelete } from "@/utils/swal";
import { useSchedule } from "@/views/schedule/parts";
import {
  deleteQuiz,
  fetchAttempt,
  fetchQuiz,
  fetchQuizResults,
  saveAnswers,
  setPublished,
  startQuiz,
  submitAttempt,
} from "@/redux/apiCalls/quizApicalls";

const two = (n) => String(n).padStart(2, "0");
const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${two(Math.floor(s / 60))}:${two(s % 60)}`;
};

// the rules line: questions, points, pass mark, time, attempts, window
function Rules({ quiz }) {
  const t = useT();
  const { when } = useSchedule();
  return (
    <ul className="quiz-rules">
      <li>
        <i className="bi bi-list-ol"></i> {t("quiz.rulesQuestions", { n: quiz.questionsCount ?? quiz.questions?.length ?? 0 })}
      </li>
      <li>
        <i className="bi bi-flag"></i> {t("quiz.rulesPass", { n: quiz.passPercent })}
      </li>
      <li>
        <i className="bi bi-stopwatch"></i> {quiz.timeLimitMinutes ? t("quiz.rulesTime", { n: quiz.timeLimitMinutes }) : t("quiz.rulesNoTime")}
      </li>
      <li>
        <i className="bi bi-arrow-repeat"></i> {quiz.maxAttempts ? t("quiz.rulesAttempts", { n: quiz.maxAttempts }) : t("quiz.rulesUnlimited")}
      </li>
      {quiz.opensAt && (
        <li>
          <i className="bi bi-door-open"></i> {t("quiz.opens", { date: when(quiz.opensAt) })}
        </li>
      )}
      {quiz.closesAt && (
        <li>
          <i className="bi bi-door-closed"></i> {t("quiz.closes", { date: when(quiz.closesAt) })}
        </li>
      )}
    </ul>
  );
}

// a submitted attempt: score, pass/fail and (when allowed) every question with the right answer
export function ResultView({ result, passPercent }) {
  const t = useT();
  return (
    <div className="schedule-box">
      <div className={`quiz-score ${result.passed ? "pass" : "fail"}`}>
        <i className={`bi ${result.passed ? "bi-trophy-fill" : "bi-x-circle"}`}></i>
        <div>
          <b className="ltr">{result.percent}%</b>
          <span className="ltr">
            {result.score} / {result.maxScore}
          </span>
          <span>{t(result.passed ? "quiz.passed" : "quiz.failed", { n: passPercent })}</span>
          {result.autoSubmitted && <small>{t("quiz.autoSubmitted")}</small>}
        </div>
      </div>
      {result.review ? (
        <ol className="quiz-review">
          {result.review.map((q) => (
            <li key={q._id} className={q.right ? "right" : "wrong"}>
              <p>
                <i className={`bi ${q.right ? "bi-check-circle-fill" : "bi-x-circle-fill"}`}></i> {q.text}{" "}
                <small className="ltr">({q.points})</small>
              </p>
              <ul>
                {q.options.map((o, i) => (
                  <li key={i} className={`${q.correct.includes(i) ? "correct" : ""} ${q.selected.includes(i) ? "picked" : ""}`}>
                    {q.correct.includes(i) ? "✔ " : q.selected.includes(i) ? "✘ " : ""}
                    {o}
                    {q.selected.includes(i) && <small> · {t("quiz.yourAnswer")}</small>}
                  </li>
                ))}
              </ul>
              {q.explanation && <p className="quiz-explanation">{q.explanation}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="quiz-hint">{t("quiz.answersHidden")}</p>
      )}
    </div>
  );
}

// taking the quiz: questions, timer, autosave, submit
function TakeQuiz({ quizId }) {
  const t = useT();
  const dispatch = useDispatch();
  const data = useSelector((state) => state.quiz.attempt);
  const [answers, setAnswers] = useState(() =>
    Object.fromEntries((data?.attempt.answers ?? []).map((a) => [a.question, a.selected]))
  );
  const [now, setNow] = useState(() => Date.now());
  const submitted = useRef(false);
  // the server's clock decides; shift the deadline by the difference to this device's clock
  const offset = data ? data.receivedAt - new Date(data.serverNow).getTime() : 0;
  const deadline = data?.attempt.deadline ? new Date(data.attempt.deadline).getTime() + offset : null;
  const list = () => Object.entries(answers).map(([question, selected]) => ({ question, selected }));

  const submit = useCallback(
    (auto = false) => {
      if (submitted.current || !data) return;
      submitted.current = true;
      dispatch(submitAttempt(data.attempt._id, Object.entries(answers).map(([question, selected]) => ({ question, selected })), quizId));
      if (auto) window.scrollTo(0, 0);
    },
    [dispatch, data, answers, quizId]
  );

  // the clock; at zero the answers are handed in by themselves
  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [deadline]);
  useEffect(() => {
    if (deadline && now >= deadline) submit(true);
  }, [now, deadline, submit]);

  // autosave a moment after each change
  useEffect(() => {
    if (!data) return;
    const id = setTimeout(() => dispatch(saveAnswers(data.attempt._id, list())), 800);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);

  // leaving the page by mistake
  useEffect(() => {
    const warn = (e) => {
      if (!submitted.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  if (!data) return null;
  const pick = (q, index) =>
    setAnswers((a) => {
      if (q.type !== "multi") return { ...a, [q._id]: [index] };
      const cur = a[q._id] ?? [];
      return { ...a, [q._id]: cur.includes(index) ? cur.filter((x) => x !== index) : [...cur, index] };
    });
  const answeredCount = data.questions.filter((q) => (answers[q._id] ?? []).length).length;
  const left = deadline ? deadline - now : null;
  const askSubmit = () => {
    const missing = data.questions.length - answeredCount;
    confirmAction(missing ? t("quiz.unansweredWarn", { n: missing }) : t("quiz.submitText"), t("quiz.submit")).then((ok) => ok && submit());
  };

  return (
    <div>
      <div className={`quiz-bar ${left !== null && left < 60000 ? "hurry" : ""}`}>
        <span>{t("quiz.answered", { n: answeredCount, total: data.questions.length })}</span>
        {left !== null && (
          <b className="ltr">
            <i className="bi bi-stopwatch"></i> {clock(left)}
          </b>
        )}
        <button className="courses-button" onClick={askSubmit}>
          {t("quiz.submit")}
        </button>
      </div>
      <ol className="quiz-take">
        {data.questions.map((q) => (
          <li key={q._id} className="schedule-box">
            <p className="quiz-q-text">
              {q.text} <small className="ltr">({q.points})</small>
            </p>
            {q.type === "multi" && <p className="quiz-hint">{t("quiz.chooseAll")}</p>}
            {q.options.map((o) => {
              const on = (answers[q._id] ?? []).includes(o.index);
              return (
                <label key={o.index} className={`quiz-choice ${on ? "on" : ""}`}>
                  <input type={q.type === "multi" ? "checkbox" : "radio"} name={q._id} checked={on} onChange={() => pick(q, o.index)} />
                  {o.text}
                </label>
              );
            })}
          </li>
        ))}
      </ol>
      <button className="courses-button" onClick={askSubmit}>
        <i className="bi bi-send"></i> {t("quiz.submit")}
      </button>
    </div>
  );
}

function TeacherView({ data }) {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const router = useRouter();
  const results = useSelector((state) => state.quiz.results);
  const { quiz } = data;
  useEffect(() => {
    dispatch(fetchQuizResults(quiz._id));
  }, [dispatch, quiz._id]);
  const remove = () =>
    confirmDelete(t("quiz.deleteText")).then(async (ok) => {
      const courseId = ok && (await dispatch(deleteQuiz(quiz._id)));
      if (courseId) router.push(`/courses/${courseId}`);
    });

  return (
    <>
      <div className="schedule-actions" style={{ marginBottom: 12 }}>
        <span className={`course-badge ${quiz.published ? "green" : ""}`}>{t(quiz.published ? "quiz.isPublished" : "quiz.isDraft")}</span>
        {data.canEdit && (
          <>
            <button className="courses-button" onClick={() => dispatch(setPublished(quiz._id, !quiz.published))}>
              {t(quiz.published ? "quiz.unpublish" : "quiz.publish")}
            </button>
            <Link href={`/quizzes/${quiz._id}/edit`} className="courses-button secondary">
              <i className="bi bi-pencil"></i> {t("quiz.edit")}
            </Link>
            <button className="courses-button danger" onClick={remove}>
              <i className="bi bi-trash"></i>
            </button>
          </>
        )}
      </div>
      <Rules quiz={quiz} />
      <div className="schedule-box table-scroll">
        <h2>
          <i className="bi bi-bar-chart"></i> {t("quiz.resultsTitle")}
          {results?.quiz?._id === quiz._id && results.average !== null && (
            <small>{t("quiz.resultsSummary", { avg: results.average, passed: results.passed, n: results.rows.length })}</small>
          )}
        </h2>
        {results?.quiz?._id !== quiz._id ? null : results.rows.length === 0 ? (
          <p>{t("quiz.noResults")}</p>
        ) : (
          <table className="attendance-table">
            <thead>
              <tr>
                <th>{t("col.student")}</th>
                <th>{t("quiz.best")}</th>
                <th>{t("quiz.attemptsCol")}</th>
                <th>{t("quiz.lastTry")}</th>
              </tr>
            </thead>
            <tbody>
              {results.rows.map((r) => (
                <tr key={r.student._id}>
                  <td>{r.student.studentname}</td>
                  <td>
                    {r.best === null ? (
                      <span className="course-badge yellow">{t("quiz.inProgress")}</span>
                    ) : (
                      <span className={`course-badge ${r.passed ? "green" : "red"} ltr`}>{r.best}%</span>
                    )}
                  </td>
                  <td>{r.attempts}</td>
                  <td>{r.last ? date(r.last) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="schedule-box">
        <h2>
          <i className="bi bi-list-ol"></i> {t("quiz.questions", { n: quiz.questions.length })}
        </h2>
        <ol className="quiz-review">
          {quiz.questions.map((q) => (
            <li key={q._id}>
              <p>
                {q.text} <small className="ltr">({q.points})</small>
              </p>
              <ul>
                {q.options.map((o, i) => (
                  <li key={i} className={q.correct.includes(i) ? "correct" : ""}>
                    {q.correct.includes(i) ? "✔ " : ""}
                    {o}
                  </li>
                ))}
              </ul>
              {q.explanation && <p className="quiz-explanation">{q.explanation}</p>}
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

function StudentView({ data, quizId }) {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const attempt = useSelector((state) => state.quiz.attempt);
  const result = useSelector((state) => state.quiz.result);
  const { quiz, mine, attempts } = data;

  if (attempt?.quizId === quizId) return <TakeQuiz key={attempt.attempt._id} quizId={quizId} />;
  const canStart = quiz.window === "open" && (mine.attemptsLeft === null || mine.attemptsLeft > 0);
  const begin = () =>
    mine.open || !quiz.timeLimitMinutes
      ? dispatch(startQuiz(quizId))
      : confirmAction(t("quiz.startTimed", { n: quiz.timeLimitMinutes }), t("quiz.start")).then((ok) => ok && dispatch(startQuiz(quizId)));

  return (
    <>
      {result && <ResultView result={result} passPercent={quiz.passPercent} />}
      <Rules quiz={quiz} />
      {mine.passed && (
        <p className="course-note">
          <i className="bi bi-patch-check-fill"></i> {t("quiz.youPassed", { n: mine.best })}
        </p>
      )}
      <div className="schedule-actions" style={{ margin: "12px 0" }}>
        {mine.open ? (
          <button className="courses-button" onClick={begin}>
            <i className="bi bi-play-fill"></i> {t("quiz.continue")}
          </button>
        ) : canStart ? (
          <button className="courses-button" onClick={begin}>
            <i className="bi bi-play-fill"></i> {t(mine.attempts ? "quiz.tryAgain" : "quiz.start")}
          </button>
        ) : (
          <span className="course-badge">
            {quiz.window === "notOpen" ? t("quiz.notOpenYet") : quiz.window === "closed" ? t("quiz.closed") : t("quiz.noAttemptsLeft")}
          </span>
        )}
        {mine.attemptsLeft !== null && <small>{t("quiz.attemptsLeft", { n: mine.attemptsLeft })}</small>}
      </div>
      {attempts.length > 0 && (
        <div className="schedule-box">
          <h2>
            <i className="bi bi-clock-history"></i> {t("quiz.myAttempts")}
          </h2>
          <ul className="session-list">
            {attempts.map((a) => (
              <li key={a._id} className="session-item">
                <span className="session-title">{date(a.submittedAt)}</span>
                <span className={`course-badge ${a.passed ? "green" : "red"} ltr`}>
                  {a.percent}% ({a.score}/{a.maxScore})
                </span>
                <button className="courses-button secondary" onClick={() => dispatch(fetchAttempt(a._id))}>
                  {t("quiz.review")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export default function QuizPage() {
  const t = useT();
  const dispatch = useDispatch();
  const { id } = useParams();
  const data = useSelector((state) => state.quiz.quiz);
  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchQuiz(id));
  }, [dispatch, id]);

  if (data?.error && data.quizId === id) {
    return (
      <section className="schedule-page">
        <div className="lecture-refused">
          <i className="bi bi-lock"></i>
          <h2>{data.error}</h2>
        </div>
      </section>
    );
  }
  if (data?.quiz?._id !== id) return <section className="schedule-page" />;
  const { quiz, course } = data;
  return (
    <section className="schedule-page">
      <Link href={quiz.lesson?._id ? `/posts/details/${quiz.lesson._id}` : `/courses/${course._id}`} className="lecture-back">
        <i className="bi bi-arrow-left"></i> {quiz.lesson?.title ?? course.title}
      </Link>
      <h1>
        <i className={`bi ${quiz.kind === "exam" ? "bi-file-earmark-text" : "bi-patch-question"}`}></i> {quiz.title}{" "}
        <span className="course-badge">{t(quiz.kind === "exam" ? "quiz.kindExam" : "quiz.kindQuiz")}</span>
      </h1>
      {quiz.description && <p style={{ marginBottom: 12 }}>{quiz.description}</p>}
      {data.canManage ? <TeacherView data={data} /> : <StudentView data={data} quizId={id} />}
    </section>
  );
}
