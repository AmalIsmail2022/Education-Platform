import { json, readJson, readForm } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import { cloudinaryUpload, cloudinaryRemove, toStoredFile, AUTO } from "@/lib/cloudinary";
import {
  CourseModel,
  UserModel,
  PostModel,
  CategoryModel,
  ClassGroupModel,
  CommentModel,
  PostStudentModel,
  LectureViewModel,
  PurchaseModel,
  ClassSessionModel,
  TimetableSlotModel,
  LessonProgressModel,
  CertificateModel,
  QuizModel,
  QuizAttemptModel,
  StudentCommentModel,
  ReportCommentModel,
  validateCreateCourse,
  validateUpdateCourse,
} from "@/models";
import { courseCompletion } from "./certificateService";
import {
  classIdsOf,
  completedByCourse,
  courseAccess,
  purchasedLessonIds,
  removeTypeOf,
  sameId,
  sequenceLocks,
} from "./courseAccess";

const TEACHER_FIELDS = "username profilePhoto";
const MAX_COVER_SIZE = 5 * 1024 * 1024;

async function lessonCounts(courseIds) {
  const counts = await PostModel.aggregate([
    { $match: { course: { $in: courseIds } } },
    { $group: { _id: "$course", n: { $sum: 1 } } },
  ]);
  return Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
}

// subject title -> its Arabic name, so cards and course pages can show it
async function subjectNamesAr() {
  const subjects = await CategoryModel.find({ titleAr: { $nin: [null, ""] } }).select("title titleAr").lean();
  return Object.fromEntries(subjects.map((s) => [s.title, s.titleAr]));
}

// course cards for lists; `classIds` (a student's classes) marks the ones they can open
async function courseCards(courses, viewer, classIds) {
  const [counts, namesAr] = await Promise.all([lessonCounts(courses.map((c) => c._id)), subjectNamesAr()]);
  const completed = viewer?.kind === "student" ? await completedByCourse(viewer.id, courses.map((c) => c._id)) : {};
  return courses.map(({ students, ...course }) => {
    const enrolled = viewer?.kind === "student" && students.some((s) => sameId(s, viewer.id));
    const viaClass = !!course.classGroup && !!classIds?.has(String(course.classGroup._id ?? course.classGroup));
    return {
      ...course,
      description: course.description.slice(0, 220),
      descriptionAr: (course.descriptionAr ?? "").slice(0, 220),
      categoryAr: namesAr[course.category] ?? "",
      lessonsCount: counts[String(course._id)] ?? 0,
      ...(viewer?.kind === "student"
        ? { completedCount: completed[String(course._id)]?.size ?? 0 }
        : {}),
      studentsCount: students.length,
      enrolled,
      viaClass,
    };
  });
}

// subject must exist; class (optional) must exist
async function checkCourseRefs(body) {
  if (body.category && !(await CategoryModel.exists({ title: body.category }))) {
    return "choose one of the academy subjects";
  }
  if (body.classGroup && !(await ClassGroupModel.exists({ _id: body.classGroup }))) {
    return "class not found";
  }
  return null;
}

/**---------------------------------------------------------------
 * @desc    course catalog (?category=, ?teacher=)
 * @route   /api/v1/courses
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function listCourses({ request }) {
  const viewer = optionalAuth(request);
  const { searchParams } = request.nextUrl;
  const filter = {};
  if (searchParams.get("category")) filter.category = searchParams.get("category");
  if (/^[0-9a-f]{24}$/.test(searchParams.get("teacher") ?? "")) filter.teacher = searchParams.get("teacher");
  const courses = await CourseModel.find(filter)
    .sort({ createdAt: -1 })
    .populate("teacher", TEACHER_FIELDS)
    .populate("classGroup", "name")
    .lean();
  const classIds = viewer?.kind === "student" ? await classIdsOf(viewer.id) : null;
  return json(await courseCards(courses, viewer, classIds));
}

/**---------------------------------------------------------------
 * @desc    courses a student can open (enrolled or through his class)
 * @route   /api/v1/student/courses
 * @method  GET
 * @access  private (only logged in student)
 ----------------------------------------------------------------*/
export async function myCourses({ auth: student }) {
  const classIds = await classIdsOf(student.id);
  const courses = await CourseModel.find({
    $or: [{ students: student.id }, { classGroup: { $in: [...classIds] } }],
  })
    .sort({ createdAt: -1 })
    .populate("teacher", TEACHER_FIELDS)
    .populate("classGroup", "name")
    .lean();
  return json(await courseCards(courses, student, classIds));
}

/**---------------------------------------------------------------
 * @desc    create a course (multipart: fields + optional "cover" image)
 * @route   /api/v1/courses
 * @method  POST
 * @access  private (teachers, not assistants)
 ----------------------------------------------------------------*/
export async function createCourse({ request, auth: user }) {
  if (user.role === "assistant") {
    return json({ message: "assistants can't publish lessons" }, 403);
  }
  const { fields, file } = await readForm(request, "cover", { maxSize: MAX_COVER_SIZE });
  // the form sends the grade weights as JSON text
  if (typeof fields.gradeWeights === "string") {
    try {
      fields.gradeWeights = JSON.parse(fields.gradeWeights);
    } catch {
      return json({ message: "the grade weights must add up to 100" }, 400);
    }
  }
  const { error, value } = validateCreateCourse(fields);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const refError = await checkCourseRefs(value);
  if (refError) return json({ message: refError }, 400);

  const cover = file ? toStoredFile(await cloudinaryUpload(file, AUTO)) : undefined;
  const course = await CourseModel.create({
    title: value.title,
    description: value.description,
    titleAr: value.titleAr ?? "",
    descriptionAr: value.descriptionAr ?? "",
    category: value.category,
    price: value.price ?? 0,
    classGroup: value.classGroup || null,
    sequential: value.sequential ?? false,
    accessDays: value.accessDays ?? 0,
    ...(value.gradeWeights ? { gradeWeights: value.gradeWeights } : {}),
    teacher: user.id,
    ...(cover ? { cover } : {}),
  });
  return json({ message: "course created", course }, 201);
}

/**---------------------------------------------------------------
 * @desc    one course with its ordered lectures and what the viewer may do
 * @route   /api/v1/courses/:id
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function getCourse({ request, params }) {
  const viewer = optionalAuth(request);
  const course = await CourseModel.findById(params.id)
    .populate("teacher", TEACHER_FIELDS)
    .populate({ path: "classGroup", select: "name term", populate: { path: "term", select: "name" } })
    .lean();
  if (!course) {
    return json({ message: "course not found" }, 404);
  }
  const access = await courseAccess(course, viewer);
  const lessons = await PostModel.find({ course: course._id })
    .sort({ order: 1, createdAt: 1 })
    .select("title order type isFreePreview price assignment createdAt")
    .lean();
  // lectures this student bought one by one
  const purchasedLessons =
    viewer?.kind === "student" && !access.canView ? await purchasedLessonIds(viewer.id, lessons.map((l) => l._id)) : [];
  // a student's progress, and the lectures a sequential course keeps closed for now
  let mine = {};
  if (viewer?.kind === "student") {
    const completed = [...((await completedByCourse(viewer.id, [course._id]))[String(course._id)] ?? [])];
    const [completion, certificate] = await Promise.all([
      courseCompletion(course._id, viewer.id),
      CertificateModel.findOne({ student: viewer.id, course: course._id }).select("number issuedAt").lean(),
    ]);
    mine = {
      completion,
      certificate,
      completedLessons: completed,
      progress: { completed: completed.length, total: lessons.length, percent: lessons.length ? Math.round((completed.length / lessons.length) * 100) : 0 },
      sequenceLocks: await sequenceLocks(course, lessons, viewer.id),
    };
  }
  const { students, ...rest } = course;
  const categoryAr = (await subjectNamesAr())[course.category] ?? "";
  return json({ ...rest, categoryAr, studentsCount: students.length, lessons, access, purchasedLessons, ...mine });
}

/**---------------------------------------------------------------
 * @desc    change a course's details
 * @route   /api/v1/courses/:id
 * @method  PUT
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function updateCourse({ request, params, auth: user }) {
  const body = await readJson(request);
  const { error, value } = validateUpdateCourse(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const course = await CourseModel.findById(params.id);
  if (!course) {
    return json({ message: "course not found" }, 404);
  }
  if (!(await courseAccess(course, user)).canEdit) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const refError = await checkCourseRefs(value);
  if (refError) return json({ message: refError }, 400);
  if (value.teacher && !sameId(value.teacher, course.teacher)) {
    if (!user.isAdmin) return json({ message: "only the admin can give a course to another teacher" }, 403);
    const next = await UserModel.findById(value.teacher).select("isAdmin isApproved role").lean();
    if (!next || next.role === "assistant" || !(next.isAdmin || next.isApproved)) {
      return json({ message: "choose an approved teacher" }, 400);
    }
    course.teacher = value.teacher;
  }

  for (const field of ["title", "description", "titleAr", "descriptionAr", "category", "price", "sequential", "accessDays", "gradeWeights"]) {
    if (value[field] !== undefined) course[field] = value[field];
  }
  if (value.classGroup !== undefined) course.classGroup = value.classGroup || null;
  await course.save();
  // lectures carry the subject too
  if (value.category) await PostModel.updateMany({ course: course._id }, { category: value.category });
  return json({ message: "course updated" });
}

/**---------------------------------------------------------------
 * @desc    change the course cover image
 * @route   /api/v1/courses/cover/:id
 * @method  PUT
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function updateCourseCover({ request, params, auth: user }) {
  const course = await CourseModel.findById(params.id);
  if (!course) {
    return json({ message: "course not found" }, 404);
  }
  if (!(await courseAccess(course, user)).canEdit) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const { file } = await readForm(request, "cover", { maxSize: MAX_COVER_SIZE });
  if (!file) {
    return json({ message: "no image provided" }, 400);
  }
  const result = await cloudinaryUpload(file, AUTO);
  await cloudinaryRemove(course.cover);
  course.cover = toStoredFile(result);
  await course.save();
  return json({ message: "course updated", cover: course.cover });
}

/**---------------------------------------------------------------
 * @desc    delete a course with its lectures, files, comments and answers
 * @route   /api/v1/courses/:id
 * @method  DELETE
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function deleteCourse({ params, auth: user }) {
  const course = await CourseModel.findById(params.id);
  if (!course) {
    return json({ message: "course not found" }, 404);
  }
  if (!(await courseAccess(course, user)).canEdit) {
    return json({ message: "access denied, forbidden" }, 403);
  }
  const lessons = await PostModel.find({ course: course._id });
  const lessonIds = lessons.map((l) => l._id);
  // students paid for it: refund them (wallet adjustment) and hide it instead of deleting
  if (await PurchaseModel.exists({ $or: [{ course: course._id }, { lesson: { $in: lessonIds } }] })) {
    return json({ message: "students bought this course, it can't be deleted" }, 400);
  }
  const answers = await PostStudentModel.find({ lesson: { $in: lessonIds } });

  // files first, so a failure leaves the records in place to retry
  for (const lesson of lessons) {
    await cloudinaryRemove(lesson.image, removeTypeOf(lesson.type));
    for (const attachment of lesson.attachments) await cloudinaryRemove(attachment.file);
  }
  for (const answer of answers) await cloudinaryRemove(answer.file);
  await cloudinaryRemove(course.cover);

  await StudentCommentModel.deleteMany({ postId: { $in: answers.map((a) => a._id) } });
  await PostStudentModel.deleteMany({ _id: { $in: answers.map((a) => a._id) } });
  await CommentModel.deleteMany({ postId: { $in: lessonIds } });
  await LectureViewModel.deleteMany({ lesson: { $in: lessonIds } });
  await LessonProgressModel.deleteMany({ course: course._id });
  const quizIds = (await QuizModel.find({ course: course._id }).select("_id").lean()).map((q) => q._id);
  await QuizAttemptModel.deleteMany({ quiz: { $in: quizIds } });
  await QuizModel.deleteMany({ course: course._id });
  // certificates stay valid: they keep their own copy of the names
  await ClassSessionModel.deleteMany({ course: course._id });
  await TimetableSlotModel.deleteMany({ course: course._id });
  await ReportCommentModel.deleteMany({ course: course._id });
  await PostModel.deleteMany({ course: course._id });
  await course.deleteOne();
  return json({ message: "course deleted", courseId: course._id });
}

/**---------------------------------------------------------------
 * @desc    join or leave a free course (paid courses: phase 6)
 * @route   /api/v1/courses/enroll/:id
 * @method  PUT
 * @access  private (only logged in student)
 ----------------------------------------------------------------*/
export async function toggleEnroll({ params, auth: student }) {
  const course = await CourseModel.findById(params.id);
  if (!course) {
    return json({ message: "course not found" }, 404);
  }
  const enrolled = course.students.some((s) => sameId(s, student.id));
  if (!enrolled && course.price > 0) {
    return json({ message: "this course is paid, buy it with your wallet" }, 402);
  }
  // money was paid for it: leaving would lose the purchase
  if (enrolled && (await PurchaseModel.exists({ student: student.id, kind: "course", course: course._id }))) {
    return json({ message: "you bought this course, it stays in your courses" }, 400);
  }
  await CourseModel.updateOne(
    { _id: course._id },
    enrolled ? { $pull: { students: student.id } } : { $addToSet: { students: student.id } }
  );
  return json({ message: enrolled ? "you left the course" : "you joined the course", enrolled: !enrolled });
}
