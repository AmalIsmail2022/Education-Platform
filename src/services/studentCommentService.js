import { json, readJson } from "@/lib/http";
import { answerAccess } from "./postStudentService";
import {
  PostStudentModel,
  StudentCommentModel,
  UserModel,
  validateCreateStudentComment,
  validateUpdateStudentComment,
} from "@/models";

/**---------------------------------------------------------------
 * @desc    create new comment
 * @route   /api/v1/studentcomments
 * @method  POST
 * @access  private (the teachers of the answer's course, admin)
 ----------------------------------------------------------------*/
export async function createStudentComment({ request, auth: user }) {
  const body = await readJson(request);
  const { error } = validateCreateStudentComment(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const answer = await PostStudentModel.findById(body.postId).select("lesson student").lean();
  if (!answer) {
    return json({ message: "post not found" }, 404);
  }
  if (!(await answerAccess(answer, user)).canManage) {
    return json({ message: "access denied, you are not allowed" }, 403);
  }
  const profile = await UserModel.findById(user.id);
  const comment = await StudentCommentModel.create({
    postId: body.postId,
    text: body.text,
    user: user.id,
    username: profile.username,
  });
  return json(comment, 201);
}

/**---------------------------------------------------------------
 * @desc    get all users comments
 * @route   /api/v1/studentcomments
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function getAllStudentComments() {
  const comments = await StudentCommentModel.find().populate("user", ["-password"]);
  return json(comments);
}

/**---------------------------------------------------------------
 * @desc    delete one user comment
 * @route   /api/v1/studentcomments/:id
 * @method  DELETE
 * @access  private (only admin or owner of the comment himself)
 ----------------------------------------------------------------*/
export async function deleteOneStudentComment({ params, auth: user }) {
  const comment = await StudentCommentModel.findById(params.id);
  if (!comment) {
    return json({ message: "comment not found" }, 404);
  }
  if (!user.isAdmin && user.id !== comment.user.toString()) {
    return json({ message: "access denied, not allowed" }, 403);
  }
  await StudentCommentModel.findByIdAndDelete(params.id);
  return json({ message: "comment has been deleted" });
}

/**---------------------------------------------------------------
 * @desc    update user comment
 * @route   /api/v1/studentcomments/:id
 * @method  PUT
 * @access  private (only owner of the comment)
 ----------------------------------------------------------------*/
export async function updateStudentComment({ request, params, auth: user }) {
  const body = await readJson(request);
  const { error } = validateUpdateStudentComment(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const comment = await StudentCommentModel.findById(params.id);
  if (!comment) {
    return json({ message: "comment not found" }, 404);
  }
  if (user.id !== comment.user.toString()) {
    return json(
      { message: "access denied, only user himself can edit his comment" },
      403
    );
  }
  const updatedStudentComment = await StudentCommentModel.findByIdAndUpdate(
    params.id,
    { $set: { text: body.text } },
    { returnDocument: "after" }
  );
  return json(updatedStudentComment, 201);
}
