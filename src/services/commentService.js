import { json, readJson } from "@/lib/http";
import { notify, staffOf } from "@/lib/notify";
import { lectureAccess } from "./courseAccess";
import {
  CommentModel,
  PostModel,
  StudentModel,
  UserModel,
  validateCreateComment,
  validateReply,
  validateUpdateComment,
} from "@/models";

/**---------------------------------------------------------------
 * @desc    create new comment
 * @route   /api/v1/comments
 * @method  POST
 * @access  private (only logged in student)
 ----------------------------------------------------------------*/
export async function createComment({ request, auth: student }) {
  const body = await readJson(request);
  const { error } = validateCreateComment(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  // only students who can open the lecture (or a free preview) comment on it
  const lesson = await PostModel.findById(body.postId).populate("course", "teacher students classGroup");
  if (!lesson) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await lectureAccess(lesson, student)).canOpen) {
    return json({ message: "join the course first" }, 403);
  }
  const profile = await StudentModel.findById(student.id);
  const comment = await CommentModel.create({
    postId: body.postId,
    text: body.text,
    student: student.id,
    studentname: profile.studentname,
  });
  // a question on a lecture: the course's teacher and assistants are told
  if (lesson.course) {
    await notify(await staffOf(lesson.course), {
      type: "question",
      data: { student: profile.studentname, lecture: lesson.title },
      link: `/posts/details/${lesson._id}#comments`,
    });
  }
  return json(comment, 201);
}

/**---------------------------------------------------------------
 * @desc    answer a lecture question { text } (phase 12 Q&A)
 * @route   /api/v1/comments/replies/:id   (id = the question)
 * @method  POST
 * @access  private (the course's teacher, assistants, admin, or the student who asked)
 ----------------------------------------------------------------*/
export async function replyToComment({ request, params, auth }) {
  const { error, value } = validateReply(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const comment = await CommentModel.findById(params.id);
  if (!comment) return json({ message: "comment not found" }, 404);
  const lesson = await PostModel.findById(comment.postId).select("title course isFreePreview order createdAt").populate("course", "teacher students classGroup");
  if (!lesson) return json({ message: "post not found" }, 404);
  const asker = auth.kind === "student" && String(comment.student) === auth.id;
  const staff = auth.kind === "user" && (await lectureAccess(lesson, auth)).canManage;
  if (!asker && !staff) return json({ message: "access denied, you are not allowed" }, 403);
  const name = asker
    ? comment.studentname
    : ((await UserModel.findById(auth.id).select("username").lean())?.username ?? "");
  if (comment.replies.length >= 100) return json({ message: "this question has too many replies" }, 400);
  comment.replies.push({ author: { kind: auth.kind, id: auth.id, name }, staff, text: value.text });
  await comment.save();
  const link = `/posts/details/${lesson._id}#comments`;
  if (staff) {
    await notify([{ kind: "student", id: comment.student }], { type: "reply", data: { name, lecture: lesson.title }, link });
  } else if (lesson.course) {
    // the student added to the question: the staff who answered it are told
    const answered = new Set(comment.replies.filter((r) => r.staff).map((r) => String(r.author.id)));
    const people = (await staffOf(lesson.course)).filter((p) => answered.has(p.id));
    await notify(people, { type: "question", data: { student: name, lecture: lesson.title }, link });
  }
  return json(comment, 201);
}

/**---------------------------------------------------------------
 * @desc    remove a reply (?reply=id)
 * @route   /api/v1/comments/replies/:id
 * @method  DELETE
 * @access  private (the reply's author, the course's staff, admin)
 ----------------------------------------------------------------*/
export async function deleteReply({ request, params, auth }) {
  const replyId = new URL(request.url).searchParams.get("reply");
  const comment = await CommentModel.findById(params.id);
  const reply = comment?.replies.id(replyId);
  if (!reply) return json({ message: "reply not found" }, 404);
  const own = reply.author.kind === auth.kind && String(reply.author.id) === auth.id;
  let staff = false;
  if (!own && auth.kind === "user") {
    const lesson = await PostModel.findById(comment.postId).select("course isFreePreview order createdAt").populate("course", "teacher students classGroup");
    staff = !!lesson && (await lectureAccess(lesson, auth)).canManage;
  }
  if (!own && !staff) return json({ message: "access denied, you are not allowed" }, 403);
  reply.deleteOne();
  await comment.save();
  return json(comment);
}

/**---------------------------------------------------------------
 * @desc    get all comments
 * @route   /api/v1/comments
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function getAllComments() {
  const comments = await CommentModel.find().populate("student", ["-password"]);
  return json(comments);
}

/**---------------------------------------------------------------
 * @desc    delete one comment
 * @route   /api/v1/comments/:id
 * @method  DELETE
 * @access  private (only admin or owner of the comment himself)
 ----------------------------------------------------------------*/
export async function deleteOneComment({ params, auth: student }) {
  const comment = await CommentModel.findById(params.id);
  if (!comment) {
    return json({ message: "comment not found" }, 404);
  }
  if (!student.isAdmin && student.id !== comment.student.toString()) {
    return json({ message: "access denied, not allowed" }, 403);
  }
  await CommentModel.findByIdAndDelete(params.id);
  return json({ message: "comment has been deleted" });
}

/**---------------------------------------------------------------
 * @desc    update comment
 * @route   /api/v1/comments/:id
 * @method  PUT
 * @access  private (only owner of the comment)
 ----------------------------------------------------------------*/
export async function updateComment({ request, params, auth: student }) {
  const body = await readJson(request);
  const { error } = validateUpdateComment(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const comment = await CommentModel.findById(params.id);
  if (!comment) {
    return json({ message: "comment not found" }, 404);
  }
  if (student.id !== comment.student.toString()) {
    return json(
      { message: "access denied, only student himself can edit his comment" },
      403
    );
  }
  const updatedComment = await CommentModel.findByIdAndUpdate(
    params.id,
    { $set: { text: body.text } },
    { returnDocument: "after" }
  );
  return json(updatedComment, 201);
}
