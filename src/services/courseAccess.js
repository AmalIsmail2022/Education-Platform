import {
  ClassGroupModel,
  CourseModel,
  LessonProgressModel,
  PostModel,
  PostStudentModel,
  PurchaseModel,
  QuizAttemptModel,
  QuizModel,
  UserModel,
} from "@/models";
import { RAW, VIDEO } from "@/lib/cloudinary";

// a time-limited purchase can be renewed once it ended, or this many days before
export const RENEW_BEFORE_DAYS = 7;

export const sameId = (a, b) => !!a && !!b && String(a._id ?? a) === String(b._id ?? b);

// what a viewer (decoded token, or null for visitors) may do with a course:
//  canEdit   - the course's teacher or the admin (change the course and its lectures)
//  canManage - canEdit, or an assistant of that teacher (see answers, later: grade, codes)
//  canView   - canManage, or a student who enrolled or is in the course's class
export async function courseAccess(course, viewer) {
  const none = { canEdit: false, canManage: false, canView: false, enrolled: false, viaClass: false };
  if (!viewer) return none;
  const teacherId = course.teacher?._id ?? course.teacher;

  if (viewer.kind === "user") {
    const canEdit = !!viewer.isAdmin || sameId(teacherId, viewer.id);
    let canManage = canEdit;
    if (!canManage && viewer.role === "assistant") {
      const me = await UserModel.findById(viewer.id).select("assistantOf").lean();
      canManage = sameId(me?.assistantOf, teacherId);
    }
    return { ...none, canEdit, canManage, canView: canManage };
  }

  let enrolled = (course.students ?? []).some((s) => sameId(s, viewer.id));
  const classId = course.classGroup?._id ?? course.classGroup;
  const viaClass = !!classId && !!(await ClassGroupModel.exists({ _id: classId, students: viewer.id }));
  // a bought course with a time limit: open until the purchase ends (renewing extends it)
  let expiresAt = null;
  let expired = false;
  if (enrolled) {
    const purchase = await PurchaseModel.findOne({ student: viewer.id, kind: "course", course: course._id, expiresAt: { $ne: null } })
      .select("expiresAt")
      .lean();
    if (purchase) {
      expiresAt = purchase.expiresAt;
      expired = new Date(purchase.expiresAt) <= new Date();
      if (expired) enrolled = false;
    }
  }
  const renewable = !!expiresAt && new Date(expiresAt).getTime() - Date.now() <= RENEW_BEFORE_DAYS * 24 * 3600 * 1000;
  return { ...none, canView: enrolled || viaClass, enrolled, viaClass, expiresAt, expired, renewable };
}

// what a viewer may do with one lecture: the course access, plus
//  purchased - a student bought this lecture alone (phase 6)
//  canOpen   - watch it: course access, a bought lecture, or a free preview
//  canWork   - comment, like, hand in homework: course access or a bought lecture
//              (free previews may also be commented on and liked, not answered)
export async function lectureAccess(lecture, viewer) {
  const access = lecture.course
    ? await courseAccess(lecture.course, viewer)
    : { canEdit: false, canManage: false, canView: false, enrolled: false, viaClass: false };
  const purchased =
    !access.canView &&
    viewer?.kind === "student" &&
    !!(await PurchaseModel.exists({
      student: viewer.id,
      kind: "lesson",
      lesson: lecture._id,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }));
  const canWork = access.canView || purchased;
  // sequential courses: a student's next lecture waits for the previous one
  if (canWork && viewer?.kind === "student" && !lecture.isFreePreview) {
    const blockedBy = await sequenceBlocker(lecture, viewer.id);
    if (blockedBy) return { ...access, purchased, canWork: false, canOpen: false, blockedBy };
  }
  return { ...access, purchased, canWork, canOpen: canWork || !!lecture.isFreePreview };
}

/* ---------- sequential courses (phase 8) ---------- */

// a lecture counts as finished when it was completed and, if it has homework, answered
// a lecture counts as finished when it was completed, its homework (if any) handed
// in, and its published quizzes (if any) passed
const missingStep = (lesson, work) => {
  const id = String(lesson._id);
  if (!work.done.has(id)) return "complete";
  if (lesson.assignment?.instructions && !work.answered.has(id)) return "homework";
  if ((work.quizzesOf.get(id) ?? []).some((q) => !work.passed.has(q))) return "quiz";
  return null;
};
const finished = (lesson, work) => !missingStep(lesson, work);

async function studentWork(studentId, lessonIds) {
  const [done, answers, quizzes] = await Promise.all([
    LessonProgressModel.find({ student: studentId, lesson: { $in: lessonIds } }).select("lesson").lean(),
    PostStudentModel.find({ student: studentId, lesson: { $in: lessonIds } }).select("lesson").lean(),
    QuizModel.find({ lesson: { $in: lessonIds }, published: true }).select("lesson").lean(),
  ]);
  const passed = quizzes.length
    ? await QuizAttemptModel.distinct("quiz", { student: studentId, passed: true, quiz: { $in: quizzes.map((q) => q._id) } })
    : [];
  const quizzesOf = new Map();
  for (const q of quizzes) quizzesOf.set(String(q.lesson), [...(quizzesOf.get(String(q.lesson)) ?? []), String(q._id)]);
  return {
    done: new Set(done.map((d) => String(d.lesson))),
    answered: new Set(answers.map((a) => String(a.lesson))),
    quizzesOf,
    passed: new Set(passed.map(String)),
  };
}

// the previous lecture a student must finish first, or null when this one is open
export async function sequenceBlocker(lecture, studentId) {
  const courseId = lecture.course?._id ?? lecture.course;
  const course = await CourseModel.findById(courseId).select("sequential").lean();
  if (!course?.sequential) return null;
  const me = lecture.order !== undefined && lecture.createdAt ? lecture : await PostModel.findById(lecture._id).select("order createdAt").lean();
  const previous = await PostModel.findOne({
    course: courseId,
    $or: [{ order: { $lt: me.order } }, { order: me.order, createdAt: { $lt: me.createdAt } }],
  })
    .sort({ order: -1, createdAt: -1 })
    .select("title assignment")
    .lean();
  if (!previous) return null;
  const work = await studentWork(studentId, [previous._id]);
  const needs = missingStep(previous, work);
  if (!needs) return null;
  return {
    _id: previous._id,
    title: previous.title,
    needs,
  };
}

// course page: which of the (ordered) lectures a student can't open yet, and why
export async function sequenceLocks(course, lessons, studentId) {
  if (!course.sequential || !lessons.length) return {};
  const work = await studentWork(studentId, lessons.map((l) => l._id));
  const locks = {};
  for (let i = 1; i < lessons.length; i++) {
    const previous = lessons[i - 1];
    if (!lessons[i].isFreePreview && !finished(previous, work)) {
      locks[String(lessons[i]._id)] = { _id: previous._id, title: previous.title };
    }
  }
  return locks;
}

// completed lectures of some courses: { courseId: Set(lessonId) }
export async function completedByCourse(studentId, courseIds) {
  const rows = await LessonProgressModel.find({ student: studentId, course: { $in: courseIds } })
    .select("course lesson")
    .lean();
  const map = {};
  for (const r of rows) (map[String(r.course)] ??= new Set()).add(String(r.lesson));
  return map;
}

// the ids of the lectures of a course a student bought one by one
export async function purchasedLessonIds(studentId, lessonIds) {
  const bought = await PurchaseModel.find({
    student: studentId,
    kind: "lesson",
    lesson: { $in: lessonIds },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  })
    .select("lesson")
    .lean();
  return bought.map((p) => String(p.lesson));
}

// the ids of the classes a student is in (for course lists)
export async function classIdsOf(studentId) {
  const groups = await ClassGroupModel.find({ students: studentId }).select("_id").lean();
  return new Set(groups.map((g) => String(g._id)));
}

// Cloudinary type for a lecture's main file: used to upload it, and as the
// fallback when removing files saved without a resourceType
export const uploadTypeOf = (lectureType) => (lectureType === "pdf" ? RAW : VIDEO);
export const removeTypeOf = (lectureType) => (lectureType === "pdf" ? "image" : VIDEO);

// Lecture files never leave the server with their real address: whoever may
// open the lecture asks /api/v1/posts/play/:id for short-lived /api/v1/media links.
export const hideAttachments = (attachments = []) =>
  attachments.map(({ _id, title, downloadable }) => ({ _id, title, downloadable }));

export function hideFiles(lecture) {
  return { ...lecture, image: { url: "" }, attachments: hideAttachments(lecture.attachments) };
}

// a lecture as someone without access sees it: everything but the files
export function lockLecture(lecture) {
  return {
    ...lecture,
    locked: true,
    image: { url: "", publicId: null },
    attachments: (lecture.attachments ?? []).map(({ title, _id }) => ({ _id, title, locked: true })),
  };
}
