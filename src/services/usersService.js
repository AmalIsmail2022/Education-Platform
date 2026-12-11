import bcrypt from "bcryptjs";
import { json, readJson, readForm } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import {
  cloudinaryUpload,
  cloudinaryRemove,
  toStoredFile,
  AUTO,
} from "@/lib/cloudinary";
import {
  UserModel,
  CourseModel,
  StudentCommentModel,
  ClassGroupModel,
  validateUpdateUser,
  validateUserRole,
} from "@/models";

/**---------------------------------------------------------------
 * @desc    get all users
 * @route   /api/v1/users/profile
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function getAllUsers() {
  const users = await UserModel.find().select("-password");
  return json(users);
}

/**---------------------------------------------------------------
 * @desc    get one user
 * @route   /api/v1/users/profile/:id
 * @method  GET
 * @access  public (email only for the user himself and admin)
 ----------------------------------------------------------------*/
export async function getOneUser({ request, params }) {
  const viewer = optionalAuth(request);
  const canSeeContact = viewer?.kind === "user" && (viewer.id === params.id || viewer.isAdmin);
  const user = await UserModel.findById(params.id)
    .select(canSeeContact ? "-password" : "-password -email");
  if (!user) {
    return json({ message: "user not found" }, 404);
  }
  return json(user);
}

/**---------------------------------------------------------------
 * @desc    approve a teacher (or take the approval back)
 * @route   /api/v1/users/approve/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function toggleApproval({ params }) {
  const user = await UserModel.findById(params.id);
  if (!user) {
    return json({ message: "user not found" }, 404);
  }
  if (user.isAdmin) {
    return json({ message: "the admin account is always approved" }, 400);
  }
  user.isApproved = !user.isApproved;
  await user.save();
  return json({
    message: user.isApproved ? `${user.username} can log in now` : `${user.username} can no longer log in`,
    user: await UserModel.findById(user._id).select("-password"),
  });
}

/**---------------------------------------------------------------
 * @desc    make a user a teacher, or an assistant of a teacher
 * @route   /api/v1/users/role/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function setUserRole({ request, params }) {
  const body = await readJson(request);
  const { error } = validateUserRole(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const user = await UserModel.findById(params.id);
  if (!user) {
    return json({ message: "user not found" }, 404);
  }
  if (user.isAdmin) {
    return json({ message: "the admin's role can't be changed" }, 400);
  }
  if (body.role === "assistant") {
    const teacher = await UserModel.findById(body.assistantOf);
    if (!teacher || teacher.role !== "teacher" || teacher._id.equals(user._id)) {
      return json({ message: "choose a teacher for this assistant" }, 400);
    }
    if (await UserModel.exists({ assistantOf: user._id })) {
      return json({ message: "this teacher has assistants, change their role first" }, 400);
    }
  }
  user.role = body.role;
  user.assistantOf = body.role === "assistant" ? body.assistantOf : null;
  await user.save();
  return json({
    message: "role updated, it applies the next time this user logs in",
    user: await UserModel.findById(user._id).select("-password"),
  });
}

/**---------------------------------------------------------------
 * @desc    update one user
 * @route   /api/v1/users/profile/:id
 * @method  PUT
 * @access  private (only user himself)
 ----------------------------------------------------------------*/
export async function updateOneUser({ request, params }) {
  const body = await readJson(request);
  const { error } = validateUpdateUser(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  if (body.password) {
    const salt = await bcrypt.genSalt(10);
    body.password = await bcrypt.hash(body.password, salt);
  }
  const updatedUser = await UserModel.findByIdAndUpdate(
    params.id,
    {
      $set: {
        username: body.username,
        password: body.password,
        bio: body.bio,
      },
    },
    { returnDocument: "after" }
  )
    .select("-password");
  return json(updatedUser);
}

/**---------------------------------------------------------------
 * @desc    profile photo upload
 * @route   /api/v1/users/profile/photoupload
 * @method  POST
 * @access  private (only logged in user)
 ----------------------------------------------------------------*/
export async function proPhotoUpload({ request, auth }) {
  // profile photos: images up to 3 MB
  const { file } = await readForm(request, "image", { maxSize: 3 * 1024 * 1024 });
  // 1-validation
  if (!file) {
    return json({ message: "no file provided" }, 400);
  }
  if (!file.type.startsWith("image/")) {
    return json({ message: "the profile photo must be an image" }, 400);
  }
  // 2-upload to cloudinary
  const result = await cloudinaryUpload(file, AUTO);
  // 3-get the user from DB
  const user = await UserModel.findById(auth.id);
  // 4-delete the old profile photo if exist
  if (user.profilePhoto.publicId !== null) {
    await cloudinaryRemove(user.profilePhoto);
  }
  // 5-change the profilephoto field in the DB
  user.profilePhoto = toStoredFile(result);
  await user.save();
  // 6-send response to client
  return json({
    message: "your profile photo uploaded successfully",
    profilePhoto: user.profilePhoto,
  });
}

/**---------------------------------------------------------------
 * @desc    delete user account
 * @route   /api/v1/users/profile/:id
 * @method  DELETE
 * @access  private (only admin or user himself)
 ----------------------------------------------------------------*/
export async function deleteUserAccount({ params }) {
  // 1-get the user from DB
  const user = await UserModel.findById(params.id);
  if (!user) {
    return json({ message: "user not found" }, 404);
  }
  // 2-a teacher's courses (lectures, students' purchases, sessions) must be
  // deleted or given to another teacher first, so nothing paid for disappears
  const courses = await CourseModel.countDocuments({ teacher: user._id });
  if (courses > 0) {
    return json({ message: "this teacher still has courses, delete them or give them to another teacher first" }, 400);
  }
  // 3-delete the profile picture from cloudinary
  if (user.profilePhoto.publicId !== null) {
    await cloudinaryRemove(user.profilePhoto);
  }
  // 4-his comments on students' answers (lectures he added to others' courses stay with the course)
  await StudentCommentModel.deleteMany({ user: user._id });
  // his assistants become plain teachers again
  await UserModel.updateMany({ assistantOf: user._id }, { role: "teacher", assistantOf: null });
  // his classes keep their students but have no homeroom teacher
  await ClassGroupModel.updateMany({ homeroomTeacher: user._id }, { homeroomTeacher: null });
  // 5-delete the user himself
  await UserModel.findByIdAndDelete(params.id);
  // 6-send a response to the client
  return json({ message: "your profile has been deleted" });
}
