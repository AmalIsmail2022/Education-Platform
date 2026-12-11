import { json } from "@/lib/http";
import {
  ClassSessionModel,
  CourseModel,
  LessonProgressModel,
  PostModel,
  PostStudentModel,
  PurchaseModel,
  UserModel,
  QuizModel,
  QuizAttemptModel,
  CertificateModel,
} from "@/models";
import { completedByCourse, sameId } from "./courseAccess";
import { attendanceStats, courseIdsOf, rosterOf } from "./scheduleService";
import { balanceOf } from "./walletService";
import { feesSummaryOf } from "./invoiceService";

const DAY = 24 * 3600 * 1000;

/**---------------------------------------------------------------
 * @desc    a student's home: courses + progress + next lecture, homework to
 *          hand in, latest grades, attendance, wallet, next sessions
 * @route   /api/v1/student/dashboard
 * @method  GET
 * @access  private (student)
 ----------------------------------------------------------------*/
export async function studentDashboard({ auth: student }) {
  return json(await studentOverview(student.id));
}

// the student dashboard's data (also shown to parents for each child)
export async function studentOverview(studentId) {
  const student = { id: String(studentId), kind: "student" };
  const courseIds = await courseIdsOf(student);
  const now = new Date();
  const [courses, lessons, answers, done, sessions, upcoming, balance, fees] = await Promise.all([
    CourseModel.find({ _id: { $in: courseIds } }).select("title titleAr cover category teacher").populate("teacher", "username").lean(),
    PostModel.find({ course: { $in: courseIds } }).sort({ order: 1, createdAt: 1 }).select("title course order type assignment createdAt").lean(),
    PostStudentModel.find({ student: student.id }).select("title lesson grade createdAt").sort({ createdAt: -1 }).lean(),
    completedByCourse(student.id, courseIds),
    ClassSessionModel.find({ course: { $in: courseIds }, startsAt: { $lt: now } }).select("course records startsAt durationMinutes").lean(),
    ClassSessionModel.find({ course: { $in: courseIds }, startsAt: { $gte: new Date(now - 2 * 3600e3) } })
      .sort({ startsAt: 1 })
      .limit(5)
      .select("title startsAt durationMinutes course meetingLink room")
      .populate("course", "title")
      .lean(),
    balanceOf(student.id),
    feesSummaryOf(student.id),
  ]);
  const answered = new Set(answers.map((a) => String(a.lesson)));
  const lessonById = Object.fromEntries(lessons.map((l) => [String(l._id), l]));

  const courseRows = courses.map((c) => {
    const mine = lessons.filter((l) => sameId(l.course, c._id));
    const completed = done[String(c._id)] ?? new Set();
    const next = mine.find((l) => !completed.has(String(l._id)));
    const stats = attendanceStats(sessions.filter((s) => sameId(s.course, c._id)), student.id);
    return {
      _id: c._id,
      title: c.title,
      titleAr: c.titleAr,
      category: c.category,
      cover: c.cover,
      teacher: c.teacher,
      progress: { completed: completed.size, total: mine.length, percent: mine.length ? Math.round((completed.size / mine.length) * 100) : 0 },
      next: next ? { _id: next._id, title: next.title, type: next.type } : null,
      attendance: stats.total ? stats.percent : null,
    };
  });

  // homework not handed in yet: overdue first, then by due date, undated last
  const due = lessons
    .filter((l) => l.assignment?.instructions && !answered.has(String(l._id)))
    .map((l) => ({
      _id: l._id,
      title: l.title,
      course: courses.find((c) => sameId(c._id, l.course))?.title ?? "",
      dueDate: l.assignment.dueDate,
      overdue: !!l.assignment.dueDate && new Date(l.assignment.dueDate) < now,
    }))
    .sort((a, b) => (a.dueDate ? new Date(a.dueDate) : Infinity) - (b.dueDate ? new Date(b.dueDate) : Infinity))
    .slice(0, 10);

  const grades = answers
    .filter((a) => a.grade?.score !== undefined && a.grade !== null)
    .slice(0, 10)
    .map((a) => {
      const lesson = lessonById[String(a.lesson)];
      return {
        _id: a._id,
        title: a.title,
        lesson: lesson ? { _id: lesson._id, title: lesson.title } : null,
        score: a.grade.score,
        maxScore: lesson?.assignment?.maxScore ?? 10,
        feedback: a.grade.feedback,
        gradedAt: a.grade.gradedAt,
      };
    });

  // published quizzes / exams not passed yet that can still be taken now
  const [quizzes, myAttempts, certificates] = await Promise.all([
    QuizModel.find({ course: { $in: courseIds }, published: true }).select("title kind course lesson closesAt opensAt maxAttempts").lean(),
    QuizAttemptModel.find({ student: student.id }).select("quiz passed submittedAt").lean(),
    CertificateModel.find({ student: student.id }).select("number courseTitle issuedAt").sort({ issuedAt: -1 }).lean(),
  ]);
  const quizzesToTake = quizzes
    .filter((q) => {
      const mine = myAttempts.filter((a) => sameId(a.quiz, q._id));
      if (mine.some((a) => a.passed)) return false;
      if (q.closesAt && new Date(q.closesAt) < now) return false;
      return !q.maxAttempts || mine.filter((a) => a.submittedAt).length < q.maxAttempts;
    })
    .map((q) => ({
      _id: q._id,
      title: q.title,
      kind: q.kind,
      course: courses.find((c) => sameId(c._id, q.course))?.title ?? "",
      opensAt: q.opensAt,
      closesAt: q.closesAt,
      started: myAttempts.some((a) => sameId(a.quiz, q._id) && !a.submittedAt),
    }))
    .sort((a, b) => (a.closesAt ? new Date(a.closesAt) : Infinity) - (b.closesAt ? new Date(b.closesAt) : Infinity));

  return {
    courses: courseRows,
    due,
    grades,
    balance,
    fees,
    upcoming,
    waitingGrade: answers.filter((a) => !a.grade).length,
    quizzes: quizzesToTake.slice(0, 10),
    certificates,
  };
}

/**---------------------------------------------------------------
 * @desc    a teacher's home: courses, answers to grade, students under 75%
 *          attendance, sales, next sessions (assistants: their teacher's)
 * @route   /api/v1/teacher/dashboard
 * @method  GET
 * @access  private (teachers, assistants, admin)
 ----------------------------------------------------------------*/
export async function teacherDashboard({ auth: user }) {
  const courseIds = await courseIdsOf(user);
  const me = await UserModel.findById(user.id).select("role").lean();
  const now = new Date();
  const [courses, lessons, ungraded, pastSessions, upcoming, progress] = await Promise.all([
    CourseModel.find({ _id: { $in: courseIds } }).select("title titleAr cover category price students classGroup").lean(),
    PostModel.find({ course: { $in: courseIds } }).select("title course assignment").lean(),
    PostStudentModel.find({ grade: null, lesson: { $ne: null } })
      .select("title student lesson createdAt")
      .sort({ createdAt: 1 })
      .populate("student", "studentname profilePhoto")
      .lean(),
    ClassSessionModel.find({ course: { $in: courseIds }, startsAt: { $lt: now } }).select("course records startsAt durationMinutes").lean(),
    ClassSessionModel.find({ course: { $in: courseIds }, startsAt: { $gte: new Date(now - 2 * 3600e3) } })
      .sort({ startsAt: 1 })
      .limit(5)
      .select("title startsAt durationMinutes course meetingLink room")
      .populate("course", "title")
      .lean(),
    LessonProgressModel.find({ course: { $in: courseIds } }).select("course student").lean(),
  ]);
  const lessonById = Object.fromEntries(lessons.map((l) => [String(l._id), l]));

  // answers waiting for a grade, oldest first (only lectures of these courses)
  const toGrade = ungraded
    .filter((a) => lessonById[String(a.lesson)])
    .slice(0, 30)
    .map((a) => {
      const lesson = lessonById[String(a.lesson)];
      const course = courses.find((c) => sameId(c._id, lesson.course));
      return {
        _id: a._id,
        title: a.title,
        student: a.student,
        lesson: { _id: lesson._id, title: lesson.title },
        course: course ? { _id: course._id, title: course.title } : null,
        createdAt: a.createdAt,
        late: !!lesson.assignment?.dueDate && new Date(a.createdAt) > new Date(lesson.assignment.dueDate),
      };
    });

  const courseRows = [];
  const lowAttendance = [];
  for (const c of courses) {
    const roster = await rosterOf(c);
    const mineLessons = lessons.filter((l) => sameId(l.course, c._id)).length;
    const doneCount = progress.filter((p) => sameId(p.course, c._id)).length;
    const sessions = pastSessions.filter((s) => sameId(s.course, c._id));
    if (sessions.length) {
      for (const s of roster) {
        const stats = attendanceStats(sessions, s._id);
        if (stats.percent !== null && stats.percent < 75) {
          lowAttendance.push({ student: s, course: { _id: c._id, title: c.title }, percent: stats.percent, absent: stats.absent });
        }
      }
    }
    courseRows.push({
      _id: c._id,
      title: c.title,
      titleAr: c.titleAr,
      category: c.category,
      cover: c.cover?.url ? { url: c.cover.url } : null,
      students: roster.length,
      lectures: mineLessons,
      // average share of the lectures the students completed
      averageProgress: roster.length && mineLessons ? Math.round((doneCount / (roster.length * mineLessons)) * 100) : 0,
      toGrade: toGrade.filter((a) => a.course && sameId(a.course._id, c._id)).length,
    });
  }
  lowAttendance.sort((a, b) => a.percent - b.percent);

  // sales: courses and single lectures bought with the wallet (not for assistants)
  let sales = null;
  if (me?.role !== "assistant") {
    const purchases = await PurchaseModel.find({
      $or: [{ course: { $in: courseIds } }, { lesson: { $in: lessons.map((l) => l._id) } }],
    })
      .select("course lesson price createdAt")
      .lean();
    const since = new Date(now - 30 * DAY);
    const courseOf = (p) => (p.course ? String(p.course) : String(lessonById[String(p.lesson)]?.course ?? ""));
    sales = {
      count: purchases.length,
      total: purchases.reduce((s, p) => s + p.price, 0),
      last30Days: purchases.filter((p) => new Date(p.createdAt) >= since).reduce((s, p) => s + p.price, 0),
      byCourse: courses
        .map((c) => {
          const mine = purchases.filter((p) => courseOf(p) === String(c._id));
          return { _id: c._id, title: c.title, count: mine.length, total: mine.reduce((s, p) => s + p.price, 0) };
        })
        .filter((x) => x.count > 0)
        .sort((a, b) => b.total - a.total),
    };
  }

  return json({ courses: courseRows, toGrade, lowAttendance: lowAttendance.slice(0, 30), sales, upcoming });
}
