import { json, readJson } from "@/lib/http";
import { notifyFamilies } from "@/lib/notify";
import {
  CourseModel,
  LessonProgressModel,
  PostModel,
  PostStudentModel,
  StudentModel,
  ClassGroupModel,
  QuizModel,
  QuizAttemptModel,
  ReportCommentModel,
  TermModel,
  validateGrade,
} from "@/models";
import { courseAccess, lectureAccess, sameId } from "./courseAccess";
import { answerAccess } from "./postStudentService";

/**---------------------------------------------------------------
 * @desc    mark a lecture completed ({ done: true }) or not ({ done: false });
 *          the player calls it when the video ends
 * @route   /api/v1/posts/complete/:id
 * @method  POST
 * @access  private (students who can open the lecture)
 ----------------------------------------------------------------*/
export async function completeLecture({ request, params, auth: student }) {
  const { done = true } = await readJson(request);
  const post = await PostModel.findById(params.id).populate("course", "teacher students classGroup").lean();
  if (!post) return json({ message: "post not found" }, 404);
  if (!(await lectureAccess(post, student)).canOpen) {
    return json({ message: "join the course first" }, 403);
  }
  const key = { student: student.id, lesson: post._id };
  if (done) {
    await LessonProgressModel.updateOne(key, { $setOnInsert: { ...key, course: post.course._id } }, { upsert: true });
  } else {
    await LessonProgressModel.deleteOne(key);
  }
  const [completed, total] = await Promise.all([
    LessonProgressModel.countDocuments({ student: student.id, course: post.course._id }),
    PostModel.countDocuments({ course: post.course._id }),
  ]);
  return json({
    message: done ? "lecture completed" : "lecture marked as not completed",
    done: !!done,
    progress: { completed, total, percent: total ? Math.round((completed / total) * 100) : 0 },
  });
}

/**---------------------------------------------------------------
 * @desc    grade an answer ({ score, feedback }); score null takes the grade back
 * @route   /api/v1/poststudent/grade/:id
 * @method  PUT
 * @access  private (the teachers of the answer's course, admin)
 ----------------------------------------------------------------*/
export async function gradeAnswer({ request, params, auth: user }) {
  const { error, value } = validateGrade(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const answer = await PostStudentModel.findById(params.id);
  if (!answer) return json({ message: "post not found" }, 404);
  if (!(await answerAccess(answer, user)).canManage) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  if (value.score === null) {
    answer.grade = null;
  } else {
    const lesson = answer.lesson ? await PostModel.findById(answer.lesson).select("assignment").lean() : null;
    const maxScore = lesson?.assignment?.maxScore ?? 10;
    if (value.score > maxScore) {
      return json({ message: "the score is more than the full mark", maxScore }, 400);
    }
    answer.grade = { score: value.score, feedback: value.feedback ?? "", gradedBy: user.id, gradedAt: new Date() };
  }
  await answer.save();
  if (answer.grade) {
    const lesson = answer.lesson ? await PostModel.findById(answer.lesson).select("title assignment").lean() : null;
    await notifyFamilies([answer.student], {
      type: "grade",
      data: { lecture: lesson?.title ?? answer.title, score: answer.grade.score, max: lesson?.assignment?.maxScore ?? 10 },
      link: `/posts/student-post-details/${answer._id}`,
    });
  }
  return json({ message: value.score === null ? "grade removed" : "answer graded", grade: answer.grade });
}

/**---------------------------------------------------------------
 * @desc    gradebook: every student × every homework of a course, plus progress
 * @route   /api/v1/courses/grades/:id
 * @method  GET
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function courseGradebook({ params, auth: user }) {
  const course = await CourseModel.findById(params.id).lean();
  if (!course) return json({ message: "course not found" }, 404);
  if (!(await courseAccess(course, user)).canManage) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const lessons = await PostModel.find({ course: course._id }).sort({ order: 1, createdAt: 1 }).select("title assignment").lean();
  const homework = lessons.filter((l) => l.assignment?.instructions);
  const group = course.classGroup ? await ClassGroupModel.findById(course.classGroup).select("students").lean() : null;
  const ids = [...new Set([...(course.students ?? []), ...(group?.students ?? [])].map(String))];
  const quizzes = await QuizModel.find({ course: course._id, published: true }).sort({ createdAt: 1 }).select("title passPercent").lean();
  const term = await TermModel.findOne({ isCurrent: true }).select("name").lean();
  const [students, answers, progress, attempts, comments] = await Promise.all([
    StudentModel.find({ _id: { $in: ids } }).select("studentname profilePhoto").sort({ studentname: 1 }).lean(),
    PostStudentModel.find({ lesson: { $in: homework.map((h) => h._id) } }).select("student lesson grade createdAt").sort({ createdAt: -1 }).lean(),
    LessonProgressModel.find({ course: course._id }).select("student").lean(),
    QuizAttemptModel.find({ quiz: { $in: quizzes.map((q) => q._id) }, submittedAt: { $ne: null } }).select("quiz student percent passed").lean(),
    // this term's report card notes of the course
    term ? ReportCommentModel.find({ course: course._id, term: term._id }).select("student text").lean() : [],
  ]);
  const rows = students.map((s) => {
    const cells = homework.map((h) => {
      // the latest answer of the student to this homework
      const a = answers.find((x) => sameId(x.student, s._id) && sameId(x.lesson, h._id));
      const late = !!(a && h.assignment.dueDate && new Date(a.createdAt) > new Date(h.assignment.dueDate));
      return a ? { answer: a._id, score: a.grade?.score ?? null, late } : null;
    });
    const graded = cells.filter((c) => c?.score !== null && c?.score !== undefined);
    const outOf = homework.reduce((sum, h, i) => sum + (cells[i]?.score != null ? h.assignment.maxScore ?? 10 : 0), 0);
    const got = graded.reduce((sum, c) => sum + c.score, 0);
    const completed = progress.filter((p) => sameId(p.student, s._id)).length;
    // best % per quiz (null = not taken)
    const quizCells = quizzes.map((q) => {
      const mine = attempts.filter((a) => sameId(a.quiz, q._id) && sameId(a.student, s._id));
      if (!mine.length) return null;
      return { best: Math.max(...mine.map((a) => a.percent)), passed: mine.some((a) => a.passed), attempts: mine.length };
    });
    return {
      student: s,
      cells,
      quizCells,
      average: outOf ? Math.round((got / outOf) * 100) : null,
      progress: lessons.length ? Math.round((completed / lessons.length) * 100) : 0,
      comment: comments.find((c) => sameId(c.student, s._id))?.text ?? "",
    };
  });
  return json({
    course: { _id: course._id, title: course.title, gradeWeights: course.gradeWeights ?? { assignments: 60, quizzes: 40 } },
    term,
    homework: homework.map((h) => ({ _id: h._id, title: h.title, maxScore: h.assignment.maxScore ?? 10, dueDate: h.assignment.dueDate })),
    quizzes,
    rows,
  });
}
