import { json, readJson } from "@/lib/http";
import {
  ClassGroupModel,
  ClassSessionModel,
  CourseModel,
  LessonProgressModel,
  ParentModel,
  PostModel,
  PostStudentModel,
  QuizAttemptModel,
  QuizModel,
  ReportCommentModel,
  StudentModel,
  TermModel,
  validateReportComment,
} from "@/models";
import { courseAccess, sameId } from "./courseAccess";
import { attendanceStats } from "./scheduleService";

const DEFAULT_WEIGHTS = { assignments: 60, quizzes: 40 };

// Egyptian school scale: ممتاز / جيد جدًا / جيد / مقبول / ضعيف
const SCALE = [
  [85, "A", "excellent"],
  [75, "B", "veryGood"],
  [65, "C", "good"],
  [50, "D", "pass"],
  [0, "F", "fail"],
];
export function letterOf(percent) {
  if (percent === null || percent === undefined) return null;
  const [, letter, word] = SCALE.find(([min]) => percent >= min);
  return { letter, word };
}

const inside = (date, term) => !!date && new Date(date) >= new Date(term.startDate) && new Date(date) <= new Date(term.endDate);
const pct = (got, outOf) => (outOf > 0 ? Math.round((got / outOf) * 100) : null);

/* ---------- who may see / comment ---------- */

// the student's class in a term (with its homeroom teacher), or null
async function classInTerm(studentId, termId) {
  return ClassGroupModel.findOne({ term: termId, students: studentId }).select("name homeroomTeacher").lean();
}

export async function isParentOf(parentId, studentId) {
  return !!(await ParentModel.exists({ _id: parentId, children: studentId }));
}

// the student, their parents, the admin, and the homeroom teacher of their class that term
async function canSeeCard(viewer, studentId, group) {
  if (viewer.kind === "student") return sameId(viewer.id, studentId);
  if (viewer.kind === "parent") return isParentOf(viewer.id, studentId);
  if (viewer.kind === "user") return !!viewer.isAdmin || sameId(group?.homeroomTeacher, viewer.id);
  return false;
}

/* ---------- the numbers ---------- */

// the courses on a student's card for a term: the courses of their class that term,
// plus courses they joined themselves that aren't tied to another term's class
async function cardCourses(studentId, term, group) {
  const groupsOfTerm = (await ClassGroupModel.find({ term: term._id }).select("_id").lean()).map((g) => g._id);
  const courses = await CourseModel.find({
    $or: [
      ...(group ? [{ classGroup: group._id }] : []),
      { students: studentId, $or: [{ classGroup: null }, { classGroup: { $in: groupsOfTerm } }] },
    ],
  })
    .select("title teacher classGroup students gradeWeights")
    .populate("teacher", "username")
    .sort({ title: 1 })
    .lean();
  return courses;
}

// one course's line on the report card. Only work of the term counts:
// homework handed in (and graded) during it or due in it, quizzes taken in it or
// closed in it, sessions held in it. Missed homework / quizzes whose deadline
// passed count as 0.
async function courseResult(course, studentId, term, now = new Date()) {
  const [lessons, quizzes, sessions] = await Promise.all([
    PostModel.find({ course: course._id }).select("assignment").lean(),
    QuizModel.find({ course: course._id, published: true }).select("closesAt").lean(),
    ClassSessionModel.find({ course: course._id, startsAt: { $gte: term.startDate, $lte: term.endDate, $lt: now } })
      .select("records startsAt durationMinutes")
      .lean(),
  ]);
  const homework = lessons.filter((l) => l.assignment?.instructions);
  const [answers, attempts, completed] = await Promise.all([
    PostStudentModel.find({ student: studentId, lesson: { $in: homework.map((h) => h._id) } })
      .select("lesson grade createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    QuizAttemptModel.find({ student: studentId, quiz: { $in: quizzes.map((q) => q._id) }, submittedAt: { $ne: null } })
      .select("quiz percent submittedAt")
      .lean(),
    LessonProgressModel.countDocuments({ student: studentId, course: course._id }),
  ]);

  // homework
  let got = 0;
  let outOf = 0;
  let missed = 0;
  let counted = 0;
  for (const h of homework) {
    const max = h.assignment.maxScore ?? 10;
    const answer = answers.find((a) => sameId(a.lesson, h._id));
    if (answer) {
      if (answer.grade && answer.grade.score !== null && answer.grade.score !== undefined && inside(answer.createdAt, term)) {
        got += answer.grade.score;
        outOf += max;
        counted++;
      }
    } else if (h.assignment.dueDate && new Date(h.assignment.dueDate) < now && inside(h.assignment.dueDate, term)) {
      outOf += max;
      missed++;
      counted++;
    }
  }

  // quizzes: the best try of each
  const quizScores = [];
  let quizzesMissed = 0;
  for (const q of quizzes) {
    const mine = attempts.filter((a) => sameId(a.quiz, q._id) && inside(a.submittedAt, term));
    if (mine.length) quizScores.push(Math.max(...mine.map((a) => a.percent)));
    else if (q.closesAt && new Date(q.closesAt) < now && inside(q.closesAt, term)) {
      quizScores.push(0);
      quizzesMissed++;
    }
  }

  const assignments = pct(got, outOf);
  const quizAverage = quizScores.length ? Math.round(quizScores.reduce((s, x) => s + x, 0) / quizScores.length) : null;
  const weights = { ...DEFAULT_WEIGHTS, ...(course.gradeWeights ?? {}) };
  // a part with nothing to count yet is left out and the other part takes the whole weight
  const parts = [
    [assignments, weights.assignments],
    [quizAverage, weights.quizzes],
  ].filter(([value, weight]) => value !== null && weight > 0);
  const weightSum = parts.reduce((s, [, w]) => s + w, 0);
  const final = weightSum ? Math.round(parts.reduce((s, [v, w]) => s + v * w, 0) / weightSum) : null;
  const attendance = attendanceStats(sessions, studentId);

  return {
    course: { _id: course._id, title: course.title, teacher: course.teacher },
    weights,
    assignments: { percent: assignments, counted, missed },
    quizzes: { percent: quizAverage, counted: quizScores.length, missed: quizzesMissed },
    final,
    grade: letterOf(final),
    attendance,
    lectures: { completed, total: lessons.length },
  };
}

// the whole card (used by the card page and the parent dashboard)
export async function buildReportCard(studentId, term) {
  const group = await classInTerm(studentId, term._id);
  const courses = await cardCourses(studentId, term, group);
  const results = [];
  for (const course of courses) {
    const result = await courseResult(course, studentId, term);
    // a course joined by the student with nothing in this term is left off
    const fromClass = group && sameId(course.classGroup, group._id);
    if (!fromClass && result.final === null && result.attendance.total === 0) continue;
    results.push(result);
  }
  const comments = await ReportCommentModel.find({ student: studentId, term: term._id })
    .populate("author", "username")
    .select("course text author updatedAt")
    .lean();
  for (const r of results) {
    const c = comments.find((x) => sameId(x.course, r.course._id));
    r.comment = c ? { text: c.text, author: c.author?.username ?? "", updatedAt: c.updatedAt } : null;
  }
  const general = comments.find((x) => !x.course);

  const finals = results.map((r) => r.final).filter((x) => x !== null);
  const average = finals.length ? Math.round(finals.reduce((s, x) => s + x, 0) / finals.length) : null;
  const totals = results.reduce(
    (s, r) => ({ attended: s.attended + r.attendance.present + r.attendance.late, counted: s.counted + r.attendance.total - r.attendance.excused, absent: s.absent + r.attendance.absent }),
    { attended: 0, counted: 0, absent: 0 }
  );
  return {
    group,
    courses: results,
    summary: {
      average,
      grade: letterOf(average),
      attendance: pct(totals.attended, totals.counted),
      absent: totals.absent,
    },
    generalComment: general ? { text: general.text, author: general.author?.username ?? "", updatedAt: general.updatedAt } : null,
  };
}

// ?term=id, or the current term, or the latest one
export async function pickTerm(request) {
  const id = new URL(request.url).searchParams.get("term");
  if (id) return TermModel.findById(id).lean();
  return (await TermModel.findOne({ isCurrent: true }).lean()) ?? TermModel.findOne().sort({ startDate: -1 }).lean();
}

/**---------------------------------------------------------------
 * @desc    a student's report card for a term (?term=id, default the current term)
 * @route   /api/v1/reportcards/:id   (id = student)
 * @method  GET
 * @access  private (the student, their parents, admin, their homeroom teacher)
 ----------------------------------------------------------------*/
export async function getReportCard({ request, params, auth: viewer }) {
  const student = await StudentModel.findById(params.id).select("studentname email phone profilePhoto").lean();
  if (!student) return json({ message: "student not found" }, 404);
  const term = await pickTerm(request);
  if (!term) return json({ message: "term not found" }, 404);
  const group = await classInTerm(student._id, term._id);
  if (!(await canSeeCard(viewer, student._id, group))) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const card = await buildReportCard(student._id, term);
  const terms = await TermModel.find().select("name startDate endDate isCurrent").sort({ startDate: -1 }).lean();

  // what this viewer may write: the general note (admin, homeroom teacher) and
  // the note of each course they teach
  let canComment = { general: false, courses: [] };
  if (viewer.kind === "user") {
    const general = !!viewer.isAdmin || sameId(group?.homeroomTeacher, viewer.id);
    const courses = [];
    for (const r of card.courses) {
      const course = await CourseModel.findById(r.course._id).select("teacher").lean();
      if (course && (await courseAccess(course, viewer)).canManage) courses.push(r.course._id);
    }
    canComment = { general, courses };
  }
  // staff who may see the card can send it to the parents on WhatsApp
  const parents =
    viewer.kind === "user"
      ? await ParentModel.find({ children: student._id }).select("parentname phone").lean()
      : undefined;

  return json({
    student,
    term,
    terms,
    className: card.group?.name ?? null,
    courses: card.courses,
    summary: card.summary,
    generalComment: card.generalComment,
    canComment,
    ...(parents ? { parents } : {}),
  });
}

/**---------------------------------------------------------------
 * @desc    write (or with text "" remove) a report card note:
 *          { term, course, text } for a course, { term, course: null, text } general
 * @route   /api/v1/reportcards/comments/:id   (id = student)
 * @method  PUT
 * @access  private (course note: the course's teacher / assistants / admin;
 *          general note: admin, the student's homeroom teacher that term)
 ----------------------------------------------------------------*/
export async function saveReportComment({ request, params, auth: user }) {
  const { error, value } = validateReportComment(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const [student, term] = await Promise.all([
    StudentModel.exists({ _id: params.id }),
    TermModel.findById(value.term).lean(),
  ]);
  if (!student) return json({ message: "student not found" }, 404);
  if (!term) return json({ message: "term not found" }, 404);
  const group = await classInTerm(params.id, term._id);

  if (value.course) {
    const course = await CourseModel.findById(value.course).lean();
    if (!course) return json({ message: "course not found" }, 404);
    if (!(await courseAccess(course, user)).canManage) {
      return json({ message: "access denied, you are not allowed" }, 403);
    }
    const inCourse =
      (course.students ?? []).some((s) => sameId(s, params.id)) ||
      (!!course.classGroup && !!(await ClassGroupModel.exists({ _id: course.classGroup, students: params.id })));
    if (!inCourse) return json({ message: "this student is not in the course" }, 400);
  } else if (!user.isAdmin && !sameId(group?.homeroomTeacher, user.id)) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }

  const key = { student: params.id, term: term._id, course: value.course || null };
  if (!value.text) {
    await ReportCommentModel.deleteOne(key);
    return json({ message: "comment removed", comment: null });
  }
  const comment = await ReportCommentModel.findOneAndUpdate(
    key,
    { $set: { text: value.text, author: user.id } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )
    .populate("author", "username")
    .lean();
  return json({
    message: "comment saved",
    comment: { text: comment.text, author: comment.author?.username ?? "", updatedAt: comment.updatedAt },
  });
}
