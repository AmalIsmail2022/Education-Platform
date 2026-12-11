import { asPeople, notify } from "@/lib/notify";
import { rosterOf } from "./scheduleService";
import { json, readJson, readForm } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import { cloudinaryUpload, cloudinaryRemove, toStoredFile, resourceTypeOfFile } from "@/lib/cloudinary";
import {
  PostModel,
  CourseModel,
  CommentModel,
  PostStudentModel,
  LectureViewModel,
  PurchaseModel,
  ClassSessionModel,
  LessonProgressModel,
  QuizModel,
  QuizAttemptModel,
  validateCreatePost,
  validateUpdatePost,
  parseChapters,
} from "@/models";
import { courseAccess, lectureAccess, hideAttachments, hideFiles, lockLecture, removeTypeOf, uploadTypeOf } from "./courseAccess";

const POST_PER_PAGE = 3;
const PUBLIC_USER = "username profilePhoto";
const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;
// the lecture video / audio / PDF (Cloudinary free plan: 100 MB per video)
const MAX_LECTURE_SIZE = 100 * 1024 * 1024;

// multipart/JSON lecture fields -> what the validators expect
// (chapters come as "mm:ss Title" lines from the form)
function lectureInput(fields) {
  const input = { ...fields };
  if (typeof input.chapters === "string") {
    const chapters = parseChapters(input.chapters);
    if (chapters === null) return { error: "write each part as mm:ss followed by its title" };
    input.chapters = chapters;
  }
  return { input };
}

const assignmentOf = (value) => ({
  instructions: value.assignmentInstructions ?? "",
  dueDate: value.dueDate || null,
  maxScore: value.maxScore ?? 10,
});

// the lecture's course when the user may change it, otherwise a response to return
async function editableCourse(courseId, user) {
  const course = await CourseModel.findById(courseId);
  if (!course) return { response: json({ message: "course not found" }, 404) };
  if (!(await courseAccess(course, user)).canEdit) {
    return { response: json({ message: "access denied, you are not allowed" }, 403) };
  }
  return { course };
}

/**---------------------------------------------------------------
 * @desc    add a lecture to a course (multipart: fields + "image" = the
 *          video, audio or PDF)
 * @route   /api/v1/posts
 * @method  POST
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function createPost({ request, auth: user }) {
  if (user.role === "assistant") {
    return json({ message: "assistants can't publish lessons" }, 403);
  }
  const { fields, file } = await readForm(request, "image", { maxSize: MAX_LECTURE_SIZE });
  if (!file) {
    return json({ message: "no image provided" }, 400);
  }
  const { input, error: inputError } = lectureInput(fields);
  if (inputError) return json({ message: inputError }, 400);
  const { error, value } = validateCreatePost(input);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const { course, response } = await editableCourse(value.course, user);
  if (response) return response;

  // new lectures go to the end unless an order is given
  const last = await PostModel.findOne({ course: course._id }).sort({ order: -1 }).select("order");
  const result = await cloudinaryUpload(file, uploadTypeOf(value.type), { private: true });
  const post = await PostModel.create({
    title: value.title,
    description: value.description,
    course: course._id,
    order: value.order ?? (last?.order ?? 0) + 1,
    type: value.type,
    category: course.category,
    user: user.id,
    image: toStoredFile(result, file),
    isFreePreview: value.isFreePreview ?? false,
    maxViews: value.maxViews ?? 0,
    price: value.price ?? 0,
    chapters: value.chapters ?? [],
    assignment: assignmentOf(value),
  });
  await notify(asPeople("student", await rosterOf(course)), {
    type: "lecture",
    data: { course: course.title, lecture: post.title },
    link: `/posts/details/${post._id}`,
  });
  return json(hideFiles(post.toObject()), 201);
}

/**---------------------------------------------------------------
 * @desc    list lectures (no files: open a lecture to get them)
 * @route   /api/v1/posts
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function getAllPosts({ request }) {
  const { searchParams } = request.nextUrl;
  const pageNumber = Number(searchParams.get("pageNumber"));
  const category = searchParams.get("category");
  let query = PostModel.find(category ? { category } : {}).sort({ createdAt: -1 });
  if (pageNumber) query = query.skip((pageNumber - 1) * POST_PER_PAGE).limit(POST_PER_PAGE);
  const posts = await query
    .select("-image -attachments")
    .populate("user", PUBLIC_USER)
    .populate("course", "title");
  return json(posts);
}

/**---------------------------------------------------------------
 * @desc    one lecture; its files only for those who may open it
 * @route   /api/v1/posts/:id
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function getOnePost({ request, params }) {
  const viewer = optionalAuth(request);
  const post = await PostModel.findById(params.id)
    .populate("user", PUBLIC_USER)
    .populate("comments")
    .populate("course", "title teacher students classGroup price")
    .lean();
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const access = await lectureAccess(post, viewer);
  const canOpen = access.canOpen;
  // a student's own work on this lecture
  let mine = {};
  if (viewer?.kind === "student") {
    const [answers, done] = await Promise.all([
      PostStudentModel.find({ lesson: post._id, student: viewer.id }).select("title grade createdAt").sort({ createdAt: -1 }).lean(),
      LessonProgressModel.exists({ lesson: post._id, student: viewer.id }),
    ]);
    mine = { myAnswers: answers, completed: !!done };
  }
  // the quizzes of this lecture (teachers also see unpublished ones)
  const quizzes = await QuizModel.find({ lesson: post._id, ...(access.canManage ? {} : { published: true }) })
    .select("title kind published passPercent")
    .lean();
  if (viewer?.kind === "student" && quizzes.length) {
    const passed = await QuizAttemptModel.distinct("quiz", { student: viewer.id, passed: true, quiz: { $in: quizzes.map((q) => q._id) } });
    for (const q of quizzes) q.passed = passed.some((id) => String(id) === String(q._id));
  }
  mine.quizzes = quizzes;

  // previous / next lecture of the same course
  const siblings = await PostModel.find({ course: post.course?._id })
    .sort({ order: 1, createdAt: 1 })
    .select("title order")
    .lean();
  const index = siblings.findIndex((s) => String(s._id) === String(post._id));

  const { students, ...course } = post.course ?? {};
  const lecture = {
    ...post,
    course: post.course ? { ...course, studentsCount: students?.length ?? 0 } : null,
    access,
    previous: siblings[index - 1] ?? null,
    next: siblings[index + 1] ?? null,
    ...mine,
  };
  return json(canOpen ? hideFiles(lecture) : { ...lockLecture(lecture), blockedBy: access.blockedBy ?? null });
}

/**---------------------------------------------------------------
 * @desc    get post count
 * @route   /api/v1/posts/count
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function getPostsCount() {
  const count = await PostModel.countDocuments();
  return json(count);
}

/**---------------------------------------------------------------
 * @desc    delete a lecture with its files and comments
 * @route   /api/v1/posts/:id
 * @method  DELETE
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function deleteOnePost({ params, auth: user }) {
  const post = await PostModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const { response } = await editableCourse(post.course, user);
  if (response) return response;
  if (await PurchaseModel.exists({ kind: "lesson", lesson: post._id })) {
    return json({ message: "students bought this lecture, it can't be deleted" }, 400);
  }
  await cloudinaryRemove(post.image, removeTypeOf(post.type));
  for (const attachment of post.attachments) await cloudinaryRemove(attachment.file);
  await CommentModel.deleteMany({ postId: post._id });
  await LectureViewModel.deleteMany({ lesson: post._id });
  await LessonProgressModel.deleteMany({ lesson: post._id });
  // its quizzes stay in the course, no longer tied to a lecture
  await QuizModel.updateMany({ lesson: post._id }, { lesson: null });
  await ClassSessionModel.updateMany({ recording: post._id }, { recording: null });
  // answers stay with the student; they just lose the link to the lecture
  await PostStudentModel.updateMany({ lesson: post._id }, { lesson: null });
  await post.deleteOne();
  return json({
    message: "Lesson has been deleted successfully",
    postId: post._id,
    courseId: post.course,
  });
}

/**---------------------------------------------------------------
 * @desc    change a lecture's details, parts or assignment
 * @route   /api/v1/posts/:id
 * @method  PUT
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function updateOnePost({ request, params, auth: user }) {
  const { input, error: inputError } = lectureInput(await readJson(request));
  if (inputError) return json({ message: inputError }, 400);
  const { error, value } = validateUpdatePost(input);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const post = await PostModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const { response } = await editableCourse(post.course, user);
  if (response) return response;

  for (const field of ["title", "description", "order", "isFreePreview", "maxViews", "price", "chapters"]) {
    if (value[field] !== undefined) post[field] = value[field];
  }
  if (value.assignmentInstructions !== undefined || value.dueDate !== undefined || value.maxScore !== undefined) {
    post.assignment = {
      instructions: value.assignmentInstructions ?? post.assignment.instructions,
      dueDate: value.dueDate !== undefined ? value.dueDate || null : post.assignment.dueDate,
      maxScore: value.maxScore ?? post.assignment.maxScore ?? 10,
    };
  }
  await post.save();
  return json({ message: "lesson updated" });
}

/**---------------------------------------------------------------
 * @desc    replace the lecture's video / audio / PDF
 * @route   /api/v1/posts/upload-image/:id
 * @method  PUT
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function updateOnePostImage({ request, params, auth: user }) {
  const { file } = await readForm(request, "image", { maxSize: MAX_LECTURE_SIZE });
  if (!file) {
    return json({ message: "no image provided" }, 400);
  }
  const post = await PostModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const { response } = await editableCourse(post.course, user);
  if (response) return response;
  const result = await cloudinaryUpload(file, uploadTypeOf(post.type), { private: true });
  await cloudinaryRemove(post.image, removeTypeOf(post.type));
  post.image = toStoredFile(result, file);
  await post.save();
  return json({ message: "lesson updated" });
}

/**---------------------------------------------------------------
 * @desc    add a downloadable file to a lecture (multipart: "file",
 *          title, downloadable)
 * @route   /api/v1/posts/attachments/:id
 * @method  POST
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function addAttachment({ request, params, auth: user }) {
  const post = await PostModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const { response } = await editableCourse(post.course, user);
  if (response) return response;
  const { fields, file } = await readForm(request, "file", { maxSize: MAX_ATTACHMENT_SIZE });
  if (!file) {
    return json({ message: "no file provided" }, 400);
  }
  const title = (fields.title ?? "").trim() || file.name;
  const result = await cloudinaryUpload(file, resourceTypeOfFile(file), { private: true });
  post.attachments.push({
    title: title.slice(0, 120),
    file: toStoredFile(result, file),
    downloadable: fields.downloadable !== "false",
  });
  await post.save();
  return json({ message: "file added", attachments: hideAttachments(post.toObject().attachments) }, 201);
}

/**---------------------------------------------------------------
 * @desc    remove a lecture file (?attachment=id)
 * @route   /api/v1/posts/attachments/:id
 * @method  DELETE
 * @access  private (the course's teacher or admin)
 ----------------------------------------------------------------*/
export async function removeAttachment({ request, params, auth: user }) {
  const post = await PostModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const { response } = await editableCourse(post.course, user);
  if (response) return response;
  const attachment = post.attachments.id(request.nextUrl.searchParams.get("attachment"));
  if (!attachment) {
    return json({ message: "file not found" }, 404);
  }
  await cloudinaryRemove(attachment.file);
  attachment.deleteOne();
  await post.save();
  return json({ message: "file removed", attachments: hideAttachments(post.toObject().attachments) });
}

/**---------------------------------------------------------------
 * @desc    students' answers to a lecture's assignment
 * @route   /api/v1/posts/answers/:id
 * @method  GET
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function getLessonAnswers({ params, auth: user }) {
  const post = await PostModel.findById(params.id).populate("course", "teacher");
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await courseAccess(post.course, user)).canManage) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const answers = await PostStudentModel.find({ lesson: post._id })
    .sort({ createdAt: -1 })
    .select("title description student grade createdAt")
    .populate("student", "studentname profilePhoto");
  return json(answers);
}

/**---------------------------------------------------------------
 * @desc    toggle like
 * @route   /api/v1/posts/like/:id
 * @method  PUT
 * @access  private (students who can open the lecture)
 ----------------------------------------------------------------*/
export async function toggleLike({ params, auth: student }) {
  const post = await PostModel.findById(params.id).populate("course", "teacher students classGroup");
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await lectureAccess(post, student)).canOpen) {
    return json({ message: "join the course first" }, 403);
  }
  const isPostAlreadyLiked = post.likes.some((id) => id.toString() === student.id);
  const updated = await PostModel.findByIdAndUpdate(
    post._id,
    isPostAlreadyLiked ? { $pull: { likes: student.id } } : { $push: { likes: student.id } },
    { returnDocument: "after" }
  ).select("likes");
  return json(updated);
}
