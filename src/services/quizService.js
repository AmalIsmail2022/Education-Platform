import { json, readJson } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import {
  CourseModel,
  PostModel,
  QuizAttemptModel,
  QuizModel,
  StudentModel,
  checkQuestions,
  validateCreateQuiz,
  validateUpdateQuiz,
} from "@/models";
import { courseAccess, lectureAccess, sameId } from "./courseAccess";

// a submit that arrives a little after the deadline (slow network) still counts
const GRACE_MS = 60 * 1000;

/* ---------- helpers ---------- */

const sameSet = (a = [], b = []) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// score an answer sheet: { score, maxScore, percent, passed, perQuestion }
export function gradeAnswers(quiz, answers = []) {
  let score = 0;
  let maxScore = 0;
  const perQuestion = {};
  for (const q of quiz.questions) {
    maxScore += q.points;
    const picked = answers.find((a) => sameId(a.question, q._id))?.selected ?? [];
    const right = sameSet(picked, q.correct);
    if (right) score += q.points;
    perQuestion[String(q._id)] = right;
  }
  const percent = maxScore ? Math.round((score / maxScore) * 100) : 0;
  return { score, maxScore, percent, passed: percent >= quiz.passPercent, perQuestion };
}

function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// only answers to this quiz's questions, with option indexes that exist
function cleanAnswers(quiz, answers) {
  if (!Array.isArray(answers)) return [];
  const out = [];
  for (const a of answers) {
    const q = quiz.questions.find((x) => sameId(x._id, a?.question));
    if (!q || !Array.isArray(a.selected)) continue;
    const selected = [...new Set(a.selected.map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n < q.options.length);
    out.push({ question: q._id, selected: q.type === "multi" ? selected : selected.slice(0, 1) });
  }
  return out;
}

// close an attempt with what it has (on submit, or when its time ran out)
async function finalize(attempt, quiz, answers, auto = false) {
  const result = gradeAnswers(quiz, answers);
  attempt.answers = answers;
  attempt.submittedAt = new Date();
  attempt.score = result.score;
  attempt.maxScore = result.maxScore;
  attempt.percent = result.percent;
  attempt.passed = result.passed;
  attempt.autoSubmitted = auto;
  await attempt.save();
  return result;
}

// attempts whose time ran out without a submit are closed with their saved answers
async function closeExpired(quiz, studentId) {
  const open = await QuizAttemptModel.find({ quiz: quiz._id, student: studentId, submittedAt: null, deadline: { $ne: null } });
  for (const attempt of open) {
    if (attempt.deadline.getTime() + GRACE_MS < Date.now()) await finalize(attempt, quiz, attempt.answers, true);
  }
}

// what a viewer may do with a quiz: { canEdit, canManage, canTake }
async function quizAccess(quiz, viewer) {
  const course = await CourseModel.findById(quiz.course).lean();
  const access = await courseAccess(course, viewer);
  if (viewer?.kind !== "student") return { ...access, canTake: false, course };
  let canTake = access.canView;
  if (quiz.lesson) {
    const lesson = await PostModel.findById(quiz.lesson).populate("course", "teacher students classGroup").lean();
    canTake = !!lesson && (await lectureAccess(lesson, viewer)).canWork;
  }
  return { ...access, canTake: canTake && quiz.published, course };
}

const windowState = (quiz, now = Date.now()) =>
  quiz.opensAt && now < new Date(quiz.opensAt).getTime() ? "notOpen" : quiz.closesAt && now > new Date(quiz.closesAt).getTime() ? "closed" : "open";

// the questions as a student sees them: no right answers, in his attempt's order
function studentQuestions(quiz, layout) {
  return layout.map(({ question, options }) => {
    const q = quiz.questions.find((x) => sameId(x._id, question));
    return { _id: q._id, text: q.text, type: q.type, points: q.points, options: options.map((i) => ({ index: i, text: q.options[i] })) };
  });
}

// an attempt's result; the right answers only when the quiz shows them
function attemptResult(quiz, attempt) {
  const base = {
    _id: attempt._id,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    score: attempt.score,
    maxScore: attempt.maxScore,
    percent: attempt.percent,
    passed: attempt.passed,
    autoSubmitted: attempt.autoSubmitted,
  };
  if (!quiz.showAnswers) return base;
  const { perQuestion } = gradeAnswers(quiz, attempt.answers);
  return {
    ...base,
    review: quiz.questions.map((q) => ({
      _id: q._id,
      text: q.text,
      type: q.type,
      options: q.options,
      correct: q.correct,
      points: q.points,
      explanation: q.explanation,
      selected: attempt.answers.find((a) => sameId(a.question, q._id))?.selected ?? [],
      right: perQuestion[String(q._id)],
    })),
  };
}

function summaryOf(attempts, quiz) {
  const done = attempts.filter((a) => a.submittedAt);
  const best = done.reduce((b, a) => (b === null || a.percent > b ? a.percent : b), null);
  return {
    attempts: done.length,
    best,
    passed: done.some((a) => a.passed),
    attemptsLeft: quiz.maxAttempts ? Math.max(0, quiz.maxAttempts - done.length) : null,
    open: attempts.find((a) => !a.submittedAt)?._id ?? null,
  };
}

/* ---------- teachers ---------- */

async function checkLesson(lessonId, courseId) {
  if (!lessonId) return null;
  const lesson = await PostModel.exists({ _id: lessonId, course: courseId });
  return lesson ? null : "choose a lecture of this course";
}

/**---------------------------------------------------------------
 * @desc    create a quiz or exam
 * @route   /api/v1/quizzes
 * @method  POST
 * @access  private (the course's teacher, admin)
 ----------------------------------------------------------------*/
export async function createQuiz({ request, auth: user }) {
  const { error, value } = validateCreateQuiz(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const course = await CourseModel.findById(value.course).lean();
  if (!course) return json({ message: "course not found" }, 404);
  if (!(await courseAccess(course, user)).canEdit) return json({ message: "access denied, you are not allowed" }, 403);
  const problem = checkQuestions(value.questions);
  if (problem) return json(problem, 400);
  const lessonError = await checkLesson(value.lesson, course._id);
  if (lessonError) return json({ message: lessonError }, 400);
  if (value.opensAt && value.closesAt && new Date(value.closesAt) <= new Date(value.opensAt)) {
    return json({ message: "the exam must close after it opens" }, 400);
  }
  const quiz = await QuizModel.create({
    ...value,
    lesson: value.lesson || null,
    opensAt: value.opensAt || null,
    closesAt: value.closesAt || null,
    createdBy: user.id,
  });
  return json({ message: "quiz created", quiz }, 201);
}

/**---------------------------------------------------------------
 * @desc    change a quiz; questions can't change once students submitted
 * @route   /api/v1/quizzes/:id
 * @method  PUT
 * @access  private (the course's teacher, admin)
 ----------------------------------------------------------------*/
export async function updateQuiz({ request, params, auth: user }) {
  const { error, value } = validateUpdateQuiz(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const quiz = await QuizModel.findById(params.id);
  if (!quiz) return json({ message: "quiz not found" }, 404);
  if (!(await quizAccess(quiz, user)).canEdit) return json({ message: "access denied, you are not allowed" }, 403);
  if (value.questions) {
    if (await QuizAttemptModel.exists({ quiz: quiz._id, submittedAt: { $ne: null } })) {
      return json({ message: "students already took this quiz, its questions can't change" }, 400);
    }
    const problem = checkQuestions(value.questions);
    if (problem) return json(problem, 400);
  }
  if (value.lesson !== undefined && (await checkLesson(value.lesson, quiz.course))) {
    return json({ message: "choose a lecture of this course" }, 400);
  }
  for (const [k, v] of Object.entries(value)) quiz[k] = ["lesson", "opensAt", "closesAt"].includes(k) ? v || null : v;
  if (quiz.opensAt && quiz.closesAt && quiz.closesAt <= quiz.opensAt) {
    return json({ message: "the exam must close after it opens" }, 400);
  }
  await quiz.save();
  return json({ message: "quiz updated", quiz });
}

/**---------------------------------------------------------------
 * @desc    delete a quiz and its attempts
 * @route   /api/v1/quizzes/:id
 * @method  DELETE
 * @access  private (the course's teacher, admin)
 ----------------------------------------------------------------*/
export async function deleteQuiz({ params, auth: user }) {
  const quiz = await QuizModel.findById(params.id);
  if (!quiz) return json({ message: "quiz not found" }, 404);
  if (!(await quizAccess(quiz, user)).canEdit) return json({ message: "access denied, you are not allowed" }, 403);
  await QuizAttemptModel.deleteMany({ quiz: quiz._id });
  await quiz.deleteOne();
  return json({ message: "quiz deleted", courseId: quiz.course });
}

/**---------------------------------------------------------------
 * @desc    each student's attempts, best score and pass
 * @route   /api/v1/quizzes/results/:id
 * @method  GET
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function quizResults({ params, auth: user }) {
  const quiz = await QuizModel.findById(params.id).lean();
  if (!quiz) return json({ message: "quiz not found" }, 404);
  if (!(await quizAccess(quiz, user)).canManage) return json({ message: "access denied, you are not allowed" }, 403);
  const attempts = await QuizAttemptModel.find({ quiz: quiz._id }).sort({ startedAt: -1 }).lean();
  const ids = [...new Set(attempts.map((a) => String(a.student)))];
  const students = await StudentModel.find({ _id: { $in: ids } }).select("studentname profilePhoto").lean();
  const rows = students
    .map((s) => {
      const mine = attempts.filter((a) => sameId(a.student, s._id));
      return { student: s, ...summaryOf(mine, quiz), last: mine.find((a) => a.submittedAt)?.submittedAt ?? null };
    })
    .sort((a, b) => (b.best ?? -1) - (a.best ?? -1));
  const done = rows.filter((r) => r.best !== null);
  return json({
    quiz: { _id: quiz._id, title: quiz.title, passPercent: quiz.passPercent },
    rows,
    average: done.length ? Math.round(done.reduce((s, r) => s + r.best, 0) / done.length) : null,
    passed: rows.filter((r) => r.passed).length,
  });
}

/* ---------- everyone ---------- */

/**---------------------------------------------------------------
 * @desc    a course's quizzes: students see published ones with their best score
 * @route   /api/v1/courses/quizzes/:id
 * @method  GET
 * @access  whoever can open the course
 ----------------------------------------------------------------*/
export async function listCourseQuizzes({ request, params }) {
  const viewer = optionalAuth(request);
  const course = await CourseModel.findById(params.id).lean();
  if (!course) return json({ message: "course not found" }, 404);
  const access = await courseAccess(course, viewer);
  const isStudent = viewer?.kind === "student";
  if (!access.canView && !isStudent) return json({ message: "join the course first" }, 403);
  const quizzes = await QuizModel.find({ course: course._id, ...(access.canManage ? {} : { published: true }) })
    .sort({ createdAt: 1 })
    .populate("lesson", "title")
    .lean();
  const attempts = isStudent
    ? await QuizAttemptModel.find({ student: viewer.id, quiz: { $in: quizzes.map((q) => q._id) } }).lean()
    : [];
  return json({
    canEdit: access.canEdit,
    quizzes: quizzes.map(({ questions, ...q }) => ({
      ...q,
      questionsCount: questions.length,
      totalPoints: questions.reduce((s, x) => s + x.points, 0),
      window: windowState(q),
      ...(isStudent ? { mine: summaryOf(attempts.filter((a) => sameId(a.quiz, q._id)), q) } : {}),
    })),
  });
}

/**---------------------------------------------------------------
 * @desc    one quiz: teachers get everything, students the rules and their
 *          attempts (never the questions' right answers)
 * @route   /api/v1/quizzes/:id
 * @method  GET
 * @access  the course's teachers; students who can take it
 ----------------------------------------------------------------*/
export async function getQuiz({ request, params }) {
  const viewer = optionalAuth(request);
  const quiz = await QuizModel.findById(params.id).populate("lesson", "title").lean();
  if (!quiz) return json({ message: "quiz not found" }, 404);
  const access = await quizAccess(quiz, viewer);
  const course = { _id: access.course._id, title: access.course.title };
  if (access.canManage) {
    const submitted = await QuizAttemptModel.countDocuments({ quiz: quiz._id, submittedAt: { $ne: null } });
    return json({ quiz, course, canEdit: access.canEdit, canManage: true, submitted });
  }
  if (!access.canTake) return json({ message: "you can't take this quiz" }, 403);
  await closeExpired(quiz, viewer.id);
  const attempts = await QuizAttemptModel.find({ quiz: quiz._id, student: viewer.id }).sort({ startedAt: -1 });
  const { questions, ...rules } = quiz;
  return json({
    quiz: { ...rules, questionsCount: questions.length, totalPoints: questions.reduce((s, q) => s + q.points, 0), window: windowState(quiz) },
    course,
    mine: summaryOf(attempts, quiz),
    attempts: attempts.filter((a) => a.submittedAt).map((a) => attemptResult(quiz, a)).map(({ review, ...a }) => a),
  });
}

/**---------------------------------------------------------------
 * @desc    start an attempt (or continue the open one): the questions without answers
 * @route   /api/v1/quizzes/start/:id
 * @method  POST
 * @access  private (students who can take it)
 ----------------------------------------------------------------*/
export async function startQuiz({ params, auth: student }) {
  const quiz = await QuizModel.findById(params.id).lean();
  if (!quiz) return json({ message: "quiz not found" }, 404);
  if (!(await quizAccess(quiz, student)).canTake) return json({ message: "you can't take this quiz" }, 403);
  await closeExpired(quiz, student.id);

  let attempt = await QuizAttemptModel.findOne({ quiz: quiz._id, student: student.id, submittedAt: null });
  if (!attempt) {
    const state = windowState(quiz);
    if (state !== "open") return json({ message: state === "notOpen" ? "this exam hasn't opened yet" : "this exam is closed" }, 400);
    if (!quiz.questions.length) return json({ message: "this quiz has no questions yet" }, 400);
    const used = await QuizAttemptModel.countDocuments({ quiz: quiz._id, student: student.id });
    if (quiz.maxAttempts && used >= quiz.maxAttempts) return json({ message: "you used all your attempts" }, 400);
    const order = quiz.shuffle ? shuffled(quiz.questions) : quiz.questions;
    let deadline = quiz.timeLimitMinutes ? new Date(Date.now() + quiz.timeLimitMinutes * 60000) : null;
    // an exam's attempt can't run past its closing time
    if (quiz.closesAt && (!deadline || deadline > new Date(quiz.closesAt))) deadline = new Date(quiz.closesAt);
    attempt = await QuizAttemptModel.create({
      quiz: quiz._id,
      student: student.id,
      deadline,
      layout: order.map((q) => {
        const indexes = q.options.map((_, i) => i);
        return { question: q._id, options: quiz.shuffle && q.type !== "truefalse" ? shuffled(indexes) : indexes };
      }),
    });
  }
  return json({
    attempt: { _id: attempt._id, startedAt: attempt.startedAt, deadline: attempt.deadline, answers: attempt.answers },
    serverNow: new Date(),
    questions: studentQuestions(quiz, attempt.layout),
  });
}

async function ownOpenAttempt(attemptId, studentId) {
  const attempt = await QuizAttemptModel.findById(attemptId);
  if (!attempt || !sameId(attempt.student, studentId)) return { response: json({ message: "attempt not found" }, 404) };
  if (attempt.submittedAt) return { response: json({ message: "this attempt is already submitted" }, 400) };
  const quiz = await QuizModel.findById(attempt.quiz).lean();
  return { attempt, quiz };
}

/**---------------------------------------------------------------
 * @desc    save the answers so far ({ answers }) — survives a reload or a lost connection
 * @route   /api/v1/quizzes/attempts/:id
 * @method  PUT
 * @access  private (the student, before the deadline)
 ----------------------------------------------------------------*/
export async function saveAnswers({ request, params, auth: student }) {
  const { attempt, quiz, response } = await ownOpenAttempt(params.id, student.id);
  if (response) return response;
  if (attempt.deadline && Date.now() > attempt.deadline.getTime() + GRACE_MS) {
    return json({ message: "the time is over" }, 400);
  }
  attempt.answers = cleanAnswers(quiz, (await readJson(request)).answers);
  await attempt.save();
  return json({ saved: attempt.answers.length });
}

/**---------------------------------------------------------------
 * @desc    hand in the attempt ({ answers }); graded here, never in the browser
 * @route   /api/v1/quizzes/submit/:id
 * @method  POST
 * @access  private (the student)
 ----------------------------------------------------------------*/
export async function submitAttempt({ request, params, auth: student }) {
  const { attempt, quiz, response } = await ownOpenAttempt(params.id, student.id);
  if (response) return response;
  // after the deadline (plus a little for the network) only the saved answers count
  const late = attempt.deadline && Date.now() > attempt.deadline.getTime() + GRACE_MS;
  const answers = late ? attempt.answers : cleanAnswers(quiz, (await readJson(request)).answers);
  await finalize(attempt, quiz, answers, !!late);
  return json({ message: attempt.passed ? "quiz passed" : "quiz submitted", result: attemptResult(quiz, attempt) });
}

/**---------------------------------------------------------------
 * @desc    one submitted attempt with its review (when the quiz shows answers)
 * @route   /api/v1/quizzes/attempts/:id
 * @method  GET
 * @access  private (the student who took it, the course's teachers)
 ----------------------------------------------------------------*/
export async function getAttempt({ request, params }) {
  const viewer = optionalAuth(request);
  const attempt = await QuizAttemptModel.findById(params.id);
  if (!attempt || !attempt.submittedAt) return json({ message: "attempt not found" }, 404);
  const quiz = await QuizModel.findById(attempt.quiz).lean();
  const own = viewer?.kind === "student" && sameId(attempt.student, viewer.id);
  const access = own ? null : await quizAccess(quiz, viewer);
  if (!own && !access?.canManage) return json({ message: "access denied, you are not allowed" }, 403);
  // teachers always see the review
  return json({ quiz: { _id: quiz._id, title: quiz.title, passPercent: quiz.passPercent }, result: attemptResult(own ? quiz : { ...quiz, showAnswers: true }, attempt) });
}
