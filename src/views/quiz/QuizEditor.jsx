"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import "@/views/schedule/schedule.css";
import "./quiz.css";
import { useT } from "@/i18n";
import Loader from "@/components/loader/Loader";
import { Check, Fact, Field, FormGroup, PageTop, Panel } from "@/components/ui-page/UiPage";
import { fetchQuiz, saveQuiz } from "@/redux/apiCalls/quizApicalls";
import { fetchCourse } from "@/redux/apiCalls/courseApicalls";

const blankQuestion = () => ({ key: Math.random(), text: "", type: "single", options: ["", "", "", ""], correct: [0], points: 1, explanation: "" });
// <input type="datetime-local"> wants local "YYYY-MM-DDTHH:mm"
const localInput = (date) => {
  if (!date) return "";
  const d = new Date(date);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function QuestionEditor({ q, index, update, remove, move, count, locked }) {
  const t = useT();
  const set = (changes) => update({ ...q, ...changes });
  const setType = (type) => {
    if (type === "truefalse") return set({ type, options: [t("quiz.true"), t("quiz.false")], correct: [0] });
    const options = q.type === "truefalse" ? ["", "", "", ""] : q.options;
    set({ type, options, correct: type === "multi" ? q.correct : [q.correct[0] ?? 0] });
  };
  const toggleCorrect = (i) => {
    if (q.type !== "multi") return set({ correct: [i] });
    const correct = q.correct.includes(i) ? q.correct.filter((c) => c !== i) : [...q.correct, i].sort();
    set({ correct });
  };
  const setOption = (i, text) => set({ options: q.options.map((o, j) => (j === i ? text : o)) });
  const removeOption = (i) =>
    set({
      options: q.options.filter((_, j) => j !== i),
      correct: q.correct.filter((c) => c !== i).map((c) => (c > i ? c - 1 : c)),
    });

  return (
    <div className="qe-question">
      <div className="qe-head">
        <span className="qe-number">{index + 1}</span>
        <div className="ui-seg qe-types">
          {["single", "multi", "truefalse"].map((type) => (
            <button key={type} type="button" className={q.type === type ? "on" : ""} onClick={() => setType(type)} disabled={locked}>
              {t(`quiz.type.${type}`)}
            </button>
          ))}
        </div>
        <label className="qe-points">
          <span>{t("quiz.points")}</span>
          <input
            type="number"
            min="0.5"
            max="100"
            step="0.5"
            value={q.points}
            onChange={(e) => set({ points: e.target.value })}
            className="ui-form-input ltr"
            disabled={locked}
          />
        </label>
        {!locked && (
          <span className="qe-tools">
            <button type="button" className="ui-icon-btn" onClick={() => move(-1)} disabled={index === 0} aria-label={t("quiz.up")}>
              <i className="bi bi-arrow-up"></i>
            </button>
            <button type="button" className="ui-icon-btn" onClick={() => move(1)} disabled={index === count - 1} aria-label={t("quiz.down")}>
              <i className="bi bi-arrow-down"></i>
            </button>
            <button type="button" onClick={remove} className="ui-icon-btn danger" aria-label={t("common.delete")} disabled={count === 1}>
              <i className="bi bi-trash3"></i>
            </button>
          </span>
        )}
      </div>
      <textarea
        value={q.text}
        onChange={(e) => set({ text: e.target.value })}
        placeholder={t("quiz.questionText")}
        rows="2"
        disabled={locked}
        className="ui-form-input qe-text"
      />
      <p className="ui-hint qe-hint">
        <i className="bi bi-check2-circle"></i> {t(q.type === "multi" ? "quiz.pickAllRight" : "quiz.pickRight")}
      </p>
      <div className="qe-options">
        {q.options.map((o, i) => (
          <div key={i} className={`qe-option ${q.correct.includes(i) ? "right" : ""}`}>
            <label className="qe-mark" title={t("quiz.rightAnswer")}>
              <input
                type={q.type === "multi" ? "checkbox" : "radio"}
                checked={q.correct.includes(i)}
                onChange={() => toggleCorrect(i)}
                name={`right-${q.key}`}
                aria-label={t("quiz.rightAnswer")}
                disabled={locked}
              />
              <span className={q.type === "multi" ? "qe-box" : "qe-dot"}>
                <i className="bi bi-check-lg"></i>
              </span>
            </label>
            <input
              value={o}
              onChange={(e) => setOption(i, e.target.value)}
              placeholder={t("quiz.optionN", { n: i + 1 })}
              disabled={locked || q.type === "truefalse"}
              className="ui-form-input"
            />
            {q.type !== "truefalse" && q.options.length > 2 && !locked && (
              <button type="button" className="ui-icon-btn danger" onClick={() => removeOption(i)} aria-label={t("common.delete")}>
                <i className="bi bi-x-lg"></i>
              </button>
            )}
          </div>
        ))}
      </div>
      {q.type !== "truefalse" && q.options.length < 8 && !locked && (
        <button type="button" className="ui-btn ui-btn-ghost qe-add-option" onClick={() => set({ options: [...q.options, ""] })}>
          <i className="bi bi-plus"></i> {t("quiz.addOption")}
        </button>
      )}
      <div className="qe-explain">
        <i className="bi bi-lightbulb"></i>
        <input
          value={q.explanation}
          onChange={(e) => set({ explanation: e.target.value })}
          placeholder={t("quiz.explanation")}
          disabled={locked}
          className="ui-form-input"
        />
      </div>
    </div>
  );
}

// new quiz (?course=&lesson=) or edit (/quizzes/[id]/edit): an existing quiz loads
// first, then the form starts from it (keyed, so it starts over for another quiz)
export default function QuizEditor() {
  const t = useT();
  const dispatch = useDispatch();
  const { id } = useParams();
  const search = useSearchParams();
  const loaded = useSelector((state) => state.quiz.quiz);
  useEffect(() => {
    if (id) dispatch(fetchQuiz(id));
  }, [dispatch, id]);

  if (id && (loaded?.error || loaded?.quiz?._id !== id)) {
    return (
      <section className="ui-page">
        <PageTop eyebrow={t("quiz.editTitle")} icon="bi-patch-question" title={t("quiz.editTitle")} />
        <div className="ui-body">
          {loaded?.error ? (
            <p className="ui-empty ui-empty-box">
              <i className="bi bi-exclamation-circle"></i> {loaded.error}
            </p>
          ) : (
            <Loader label={t("common.loading")} />
          )}
        </div>
      </section>
    );
  }
  const initial = id
    ? {
        ...loaded.quiz,
        lesson: loaded.quiz.lesson?._id ?? loaded.quiz.lesson ?? "",
        opensAt: localInput(loaded.quiz.opensAt),
        closesAt: localInput(loaded.quiz.closesAt),
        questions: loaded.quiz.questions.map((x) => ({ ...x, key: x._id })),
      }
    : {
        kind: search.get("lesson") ? "quiz" : "exam",
        lesson: search.get("lesson") ?? "",
        title: "",
        description: "",
        passPercent: 50,
        timeLimitMinutes: 0,
        maxAttempts: 0,
        shuffle: false,
        showAnswers: true,
        opensAt: "",
        closesAt: "",
        published: false,
        questions: [blankQuestion()],
      };
  return (
    <QuizForm
      key={id ?? `new-${search.get("course")}-${search.get("lesson")}`}
      id={id}
      initial={initial}
      courseId={id ? loaded.quiz.course : search.get("course")}
      locked={!!id && loaded.submitted > 0}
    />
  );
}

function QuizForm({ id, initial, courseId, locked }) {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const { course } = useSelector((state) => state.course);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (courseId) dispatch(fetchCourse(courseId));
  }, [dispatch, courseId]);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const setQuestions = (fn) => setForm((f) => ({ ...f, questions: fn(f.questions) }));
  const lessons = course?._id === courseId ? course.lessons : [];
  const courseTitle = course?._id === courseId ? course.title : null;
  const totalPoints = form.questions.reduce((n, q) => n + (Number(q.points) || 0), 0);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error(t("quiz.titleRequired"));
    const bad = form.questions.findIndex((q) => !q.text.trim() || q.options.some((o) => !o.trim()) || !q.correct.length);
    if (bad >= 0) return toast.error(`${t("quiz.questionIncomplete")} (${t("quiz.questionN", { n: bad + 1 })})`);
    const body = {
      kind: form.kind,
      lesson: form.lesson || null,
      title: form.title,
      description: form.description,
      passPercent: Number(form.passPercent),
      timeLimitMinutes: Number(form.timeLimitMinutes) || 0,
      maxAttempts: Number(form.maxAttempts) || 0,
      shuffle: !!form.shuffle,
      showAnswers: !!form.showAnswers,
      opensAt: form.opensAt ? new Date(form.opensAt).toISOString() : null,
      closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
      published: !!form.published,
      ...(locked
        ? {}
        : {
            questions: form.questions.map(({ _id, text, type, options, correct, points, explanation }) => ({
              ...(_id ? { _id } : {}),
              text,
              type,
              options,
              correct,
              points: Number(points) || 1,
              explanation: explanation ?? "",
            })),
          }),
      ...(id ? {} : { course: courseId }),
    };
    setSaving(true);
    const saved = await dispatch(saveQuiz(id, body));
    setSaving(false);
    if (saved) router.push(`/quizzes/${saved._id}`);
  };

  return (
    <section className="ui-page qe">
      <PageTop
        eyebrow={courseTitle ?? t("quiz.kindQuiz")}
        icon="bi-patch-question"
        title={t(id ? "quiz.editTitle" : "quiz.newTitle")}
        text={t("teacher.quizText")}
        back={courseId ? { href: `/courses/${courseId}`, label: courseTitle ?? t("lecture.back") } : null}
      >
        <Fact icon="bi-list-ol" value={form.questions.length} label={t("teacher.questionsCount")} />
        <Fact icon="bi-star-fill" value={totalPoints} label={t("teacher.totalPoints")} />
        <Fact
          icon={form.published ? "bi-eye-fill" : "bi-eye-slash-fill"}
          value={t(form.published ? "quiz.isPublished" : "teacher.draft")}
          label={t("teacher.status")}
        />
      </PageTop>

      <div className="ui-body ui-in">
        <form onSubmit={submit} className="ui-form">
          <div className="ui-card">
            <div className="ui-form">
              <FormGroup icon="bi-sliders" title={t("teacher.quizBasics")}>
                <Field label={t("quiz.kind")} as="div">
                  <span className="ui-seg">
                    {["quiz", "exam"].map((kind) => (
                      <button key={kind} type="button" className={form.kind === kind ? "on" : ""} onClick={() => setForm((f) => ({ ...f, kind }))}>
                        <i className={`bi ${kind === "exam" ? "bi-hourglass-split" : "bi-patch-question"}`}></i>
                        {t(kind === "exam" ? "quiz.kindExam" : "quiz.kindQuiz")}
                      </button>
                    ))}
                  </span>
                </Field>
                <Field label={t("quiz.lecture")}>
                  <select value={form.lesson} onChange={set("lesson")}>
                    <option value="">{t("quiz.noLecture")}</option>
                    {lessons.map((l) => (
                      <option key={l._id} value={l._id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("quiz.title")} full>
                  <input value={form.title} onChange={set("title")} />
                </Field>
                <Field label={t("quiz.description")} full>
                  <textarea value={form.description} onChange={set("description")} rows="2" />
                </Field>
              </FormGroup>

              <FormGroup icon="bi-clock" title={t("teacher.quizRules")} text={t("quiz.zeroHint")}>
                <Field label={t("quiz.passPercent")}>
                  <input type="number" min="0" max="100" value={form.passPercent} onChange={set("passPercent")} className="ltr" />
                </Field>
                <Field label={t("quiz.timeLimit")}>
                  <input type="number" min="0" max="600" value={form.timeLimitMinutes} onChange={set("timeLimitMinutes")} className="ltr" />
                </Field>
                <Field label={t("quiz.maxAttempts")}>
                  <input type="number" min="0" max="50" value={form.maxAttempts} onChange={set("maxAttempts")} className="ltr" />
                </Field>
                <Field label={t("quiz.opensAt")}>
                  <input type="datetime-local" value={form.opensAt} onChange={set("opensAt")} />
                </Field>
                <Field label={t("quiz.closesAt")}>
                  <input type="datetime-local" value={form.closesAt} onChange={set("closesAt")} />
                </Field>
              </FormGroup>

              <FormGroup icon="bi-toggles" title={t("teacher.quizOptions")}>
                <Check checked={form.shuffle} onChange={set("shuffle")} label={t("quiz.shuffle")} />
                <Check checked={form.showAnswers} onChange={set("showAnswers")} label={t("quiz.showAnswers")} />
                <Check checked={form.published} onChange={set("published")} label={t("quiz.published")} />
              </FormGroup>
            </div>
          </div>

          <Panel icon="bi-list-ol" title={t("quiz.questions", { n: form.questions.length })} list={false}>
            {locked && (
              <p className="ui-alert tone-amber qe-locked">
                <i className="bi bi-lock"></i> <span>{t("quiz.lockedQuestions")}</span>
              </p>
            )}
            <div className="qe-list">
              {form.questions.map((q, i) => (
                <QuestionEditor
                  key={q.key}
                  q={q}
                  index={i}
                  count={form.questions.length}
                  locked={locked}
                  update={(next) => setQuestions((qs) => qs.map((x, j) => (j === i ? next : x)))}
                  remove={() => setQuestions((qs) => qs.filter((_, j) => j !== i))}
                  move={(d) =>
                    setQuestions((qs) => {
                      const a = [...qs];
                      [a[i], a[i + d]] = [a[i + d], a[i]];
                      return a;
                    })
                  }
                />
              ))}
            </div>
            {!locked && (
              <button type="button" className="qe-add" onClick={() => setQuestions((qs) => [...qs, blankQuestion()])}>
                <i className="bi bi-plus-circle"></i> {t("quiz.addQuestion")}
              </button>
            )}
          </Panel>

          <div className="ui-form-foot">
            <small className="ui-hint">
              {t("teacher.questionsCount")}: <b className="ltr">{form.questions.length}</b> · {t("teacher.totalPoints")}:{" "}
              <b className="ltr">{totalPoints}</b>
            </small>
            <button className="ui-btn ui-btn-primary" disabled={saving}>
              <i className="bi bi-save"></i> {t("quiz.save")}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
