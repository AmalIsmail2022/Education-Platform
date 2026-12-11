import { json, readJson, readForm } from "@/lib/http";
import { cloudinaryUpload, cloudinaryRemove, toStoredFile, AUTO } from "@/lib/cloudinary";
import { optionalAuth } from "@/lib/auth";
import { courseAccess, lectureAccess } from "./courseAccess";
import {
  PostModel,
  PostStudentModel,
  StudentCommentModel,
  validateCreatePostStudent,
  validateUpdatePostStudent,
} from "@/models";

const POST_PER_PAGE = 3;

// Homework answers are private: the student who wrote it, the teachers of its
// course (teacher, his assistants) and the admin. Classmates and visitors can't
// see them, so nobody copies a classmate's answer.
export async function canSeeAnswer(answer, viewer) {
  if (!viewer) return false;
  const owner = answer.student?._id ?? answer.student;
  if (viewer.kind === "student") return String(owner) === viewer.id;
  return (await answerAccess(answer, viewer)).canManage;
}

// the course access of the lecture an answer belongs to ({ canManage: admin } when it has none)
export async function answerAccess(answer, viewer) {
  const lessonId = answer.lesson?._id ?? answer.lesson;
  const lesson = lessonId ? await PostModel.findById(lessonId).select("course").populate("course", "teacher").lean() : null;
  if (lesson?.course) return courseAccess(lesson.course, viewer);
  return { canManage: !!viewer?.isAdmin && viewer.kind === "user" };
}
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 megabytes (photos of homework, PDFs)
// lists are public: no email / phone
const PUBLIC_STUDENT = "studentname profilePhoto";

/**---------------------------------------------------------------
 * @desc    create new poststudent
 * @route   /api/v1/poststudent
 * @method  POST
 * @access  private (students who can open the lecture)
 ----------------------------------------------------------------*/
export async function createPostStudent({ request, auth: student }) {
  const { fields, file } = await readForm(request, "file", { maxSize: MAX_FILE_SIZE });
  // 1-validation for file
  if (!file) {
    return json({ message: "no file provided" }, 400);
  }
  // 2-validation for data
  const { error } = validateCreatePostStudent(fields);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  // 3-the lecture it answers: the student must be able to open it
  const lesson = await PostModel.findById(fields.lesson).populate("course", "teacher students classGroup");
  if (!lesson) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await lectureAccess(lesson, student)).canWork) {
    return json({ message: "join the course first" }, 403);
  }
  // 4-upload file
  const result = await cloudinaryUpload(file, AUTO);
  // 5-create new post and save it to DB
  const post = await PostStudentModel.create({
    title: fields.title,
    description: fields.description,
    category: lesson.category,
    lesson: lesson._id,
    student: student.id,
    file: toStoredFile(result),
  });
  return json(post, 201);
}

/**---------------------------------------------------------------
 * @desc    get all poststudent
 * @route   /api/v1/poststudent
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function getAllPostStudent({ request }) {
  const { searchParams } = request.nextUrl;
  const pageNumber = Number(searchParams.get("pageNumber"));
  const category = searchParams.get("category");
  let posts;
  if (pageNumber) {
    posts = await PostStudentModel.find()
      .skip((pageNumber - 1) * POST_PER_PAGE)
      .limit(POST_PER_PAGE)
      .sort({ createdAt: -1 })
      .populate("student", PUBLIC_STUDENT);
  } else if (category) {
    posts = await PostStudentModel.find({ category })
      .sort({ createdAt: -1 })
      .populate("student", PUBLIC_STUDENT);
  } else {
    posts = await PostStudentModel.find()
      .sort({ createdAt: -1 })
      .populate("student", PUBLIC_STUDENT);
  }
  return json(posts);
}

/**---------------------------------------------------------------
 * @desc    get single poststudent
 * @route   /api/v1/poststudent/:id
 * @method  GET
 * @access  the student who wrote it, the course's teachers, admin
 ----------------------------------------------------------------*/
export async function getOnePostStudent({ request, params }) {
  const post = await PostStudentModel.findById(params.id)
    .populate("student", PUBLIC_STUDENT)
    .populate("lesson", "title assignment.maxScore")
    .populate("comments");
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await canSeeAnswer(post, optionalAuth(request)))) {
    return json({ message: "only the student and their teachers can see this answer" }, 403);
  }
  return json(post);
}

/**---------------------------------------------------------------
 * @desc    delete single poststudent
 * @route   /api/v1/poststudent/:id
 * @method  DELETE
 * @access  private (only admin or owner of the post)
 ----------------------------------------------------------------*/
export async function deleteOnePostStudent({ params, auth: student }) {
  const post = await PostStudentModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  if (!student.isAdmin && student.id !== post.student.toString()) {
    return json({ message: "access denied, forbidden" }, 403);
  }
  await PostStudentModel.findByIdAndDelete(params.id);
  await cloudinaryRemove(post.file);
  await StudentCommentModel.deleteMany({ postId: post._id });
  return json({
    message: "Answer has been deleted successfully",
    postId: post._id,
  });
}

/**---------------------------------------------------------------
 * @desc    update single poststudent
 * @route   /api/v1/poststudent/:id
 * @method  PUT
 * @access  private (owner of the post)
 ----------------------------------------------------------------*/
export async function updateOnePostStudent({ request, params, auth: student }) {
  const body = await readJson(request);
  //  1-validation
  const { error } = validateUpdatePostStudent(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  //  2-get the post from DB and check if it exist
  const post = await PostStudentModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  //  3-check if this post belong to logged in student
  if (student.id !== post.student.toString()) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  if (post.grade) {
    return json({ message: "this answer is already graded, it can't be changed" }, 400);
  }
  //  4-update the post
  const updatedPost = await PostStudentModel.findByIdAndUpdate(
    params.id,
    {
      $set: {
        title: body.title,
        description: body.description,
        category: body.category,
      },
    },
    { returnDocument: "after" }
  )
    .populate("student", PUBLIC_STUDENT)
    .populate("lesson", "title");
  return json(updatedPost);
}

/**---------------------------------------------------------------
 * @desc    update post file
 * @route   /api/v1/poststudent/upload-file/:id
 * @method  PUT
 * @access  private (owner of the post)
 ----------------------------------------------------------------*/
export async function updateOnePostFile({ request, params, auth: student }) {
  const { file } = await readForm(request, "file", { maxSize: MAX_FILE_SIZE });
  //  1-validation
  if (!file) {
    return json({ message: "no file provided" }, 400);
  }
  //  2-get the post from DB and check if it exist
  const post = await PostStudentModel.findById(params.id);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  //  3-check if this post belong to logged in student
  if (student.id !== post.student.toString()) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  if (post.grade) {
    return json({ message: "this answer is already graded, it can't be changed" }, 400);
  }
  //  4-delete old file
  await cloudinaryRemove(post.file);
  //  5-upload new file
  const result = await cloudinaryUpload(file, AUTO);
  //  6-update file in DB
  const updatedPost = await PostStudentModel.findByIdAndUpdate(
    params.id,
    { $set: { file: toStoredFile(result) } },
    { returnDocument: "after" }
  )
    .populate("student", PUBLIC_STUDENT)
    .populate("lesson", "title");
  return json(updatedPost);
}

/**---------------------------------------------------------------
 * @desc    toggle like
 * @route   /api/v1/poststudent/like/:id
 * @method  PUT
 * @access  private (the course's teachers and admin)
 ----------------------------------------------------------------*/
export async function toggleLike({ params, auth: user }) {
  const postId = params.id;
  let post = await PostStudentModel.findById(postId);
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await answerAccess(post, user)).canManage) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const isPostAlreadyLiked = post.likes.some((id) => id.toString() === user.id);
  post = await PostStudentModel.findByIdAndUpdate(
    postId,
    isPostAlreadyLiked
      ? { $pull: { likes: user.id } }
      : { $push: { likes: user.id } },
    { returnDocument: "after" }
  );
  return json(post);
}
