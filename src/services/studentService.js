import bcrypt from "bcryptjs";
import { json, readJson, readForm } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import { MAX_DEVICES, deviceIdOf, deviceLabel } from "@/lib/device";
import { forgetSuspension, logActivity } from "@/lib/activity";
import { clearFailures, ipOf, isBlocked, recordFailure } from "@/lib/rateLimit";
import { currentClassOf } from "@/services/classService";
import { canSeeAnswer } from "@/services/postStudentService";
import { cloudinaryUpload, cloudinaryRemove, toStoredFile, AUTO } from "@/lib/cloudinary";
import {
  StudentModel,
  validateSuspend,
  ActivityModel,
  NotificationModel,
  CommentModel,
  ClassGroupModel,
  LectureViewModel,
  PostStudentModel,
  CourseModel,
  ClassSessionModel,
  PaymentRequestModel,
  PurchaseModel,
  InvoiceModel,
  ReceiptModel,
  WalletTransactionModel,
  LessonProgressModel,
  QuizAttemptModel,
  CertificateModel,
  ReportCommentModel,
  ParentModel,
  validateRegisterStudent,
  validateLoginStudent,
  validateUpdateStudent,
} from "@/models";

/**---------------------------------------------------------------
 * @desc    get all students
 * @route   /api/v1/student/profile
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function getAllStudent() {
  const students = await StudentModel.find().select("-password +devices").populate("posts");
  return json(students);
}

/**---------------------------------------------------------------
 * @desc    register new student
 * @route   /api/v1/student/register
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function registerStudent({ request }) {
  const body = await readJson(request);
  const { error } = validateRegisterStudent(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  let student = await StudentModel.findOne({ email: body.email });
  if (student) {
    return json({ message: "student already existing" }, 400);
  }
  const salt = await bcrypt.genSalt(10);
  const hashPassword = await bcrypt.hash(body.password, salt);
  student = new StudentModel({
    studentname: body.studentname,
    email: body.email,
    password: hashPassword,
    phone: body.phone,
    category1: body.category1,
    category2: body.category2,
  });
  await student.save();
  // @todo - sending email(verify account)

  return json({ message: "you registered successfully, please log in" }, 201);
}

/**---------------------------------------------------------------
 * @desc    login student
 * @route   /api/v1/student/login
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function loginStudent({ request }) {
  const body = await readJson(request);
  const { error } = validateLoginStudent(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  // 10 wrong passwords per hour lock the account for the hour, 30 lock the IP
  const limitKeys = [`login:student:${String(body.email).trim().toLowerCase()}`, `login-ip:${ipOf(request)}`];
  if (await isBlocked(limitKeys.slice(0, 1), 10) || await isBlocked(limitKeys.slice(1), 30)) {
    return json({ message: "too many wrong passwords, try again in an hour or reset your password" }, 429);
  }
  const student = await StudentModel.findOne({ email: body.email }).select("+devices");
  const isPasswordMatch = student ? await bcrypt.compare(body.password, student.password) : false;
  if (!isPasswordMatch) {
    await recordFailure(limitKeys);
    return json({ message: "invalid email or password" }, 400);
  }
  await clearFailures(limitKeys.slice(0, 1));
  if (student.suspended) {
    return json({ message: "this account is suspended, contact the academy" }, 403);
  }

  // one account, at most MAX_DEVICES browsers/phones
  const deviceId = deviceIdOf(request);
  if (!deviceId) {
    return json({ message: "reload the page and try again (no device id)" }, 400);
  }
  const now = new Date();
  const known = student.devices.find((d) => d.deviceId === deviceId);
  if (known) {
    known.lastSeen = now;
  } else if (student.devices.length >= MAX_DEVICES) {
    await logActivity(student._id, "deviceLimit", request);
    return json({ message: "this account is already used on the maximum number of devices, ask the academy to reset your devices" }, 403);
  } else {
    student.devices.push({ deviceId, label: deviceLabel(request.headers.get("user-agent") ?? ""), firstSeen: now, lastSeen: now });
  }
  await student.save();
  await logActivity(student._id, "login", request);

  // @todo - sending email(verify account if not verified)
  const token = student.generateStudentToken(deviceId);
  return json({
    _id: student._id,
    isAdmin: student.isAdmin,
    profilePhoto: student.profilePhoto,
    token,
    studentname: student.studentname,
    phone: student.phone,
  });
}

/**---------------------------------------------------------------
 * @desc    get one student
 * @route   /api/v1/student/profile/:id
 * @method  GET
 * @access  public (email and phone only for the student, teachers and admin)
 ----------------------------------------------------------------*/
export async function getOneStudent({ request, params }) {
  const viewer = optionalAuth(request);
  const canSeeContact =
    viewer && (viewer.kind === "user" || (viewer.kind === "student" && viewer.id === params.id));
  const student = await StudentModel.findById(params.id).select(canSeeContact ? "-password" : "-password -email -phone");
  if (!student) {
    return json({ message: "student not found" }, 404);
  }
  // homework answers: the student sees all of his, teachers those of their courses,
  // everyone else none (the list is left out)
  let posts;
  if (viewer) {
    const answers = await PostStudentModel.find({ student: student._id }).sort({ createdAt: -1 }).lean();
    const visible = [];
    for (const answer of answers) if (await canSeeAnswer(answer, viewer)) visible.push(answer);
    if (viewer.kind === "user" || viewer.id === params.id) posts = visible;
  }
  const { posts: _hidden, ...profile } = student.toJSON();
  // the class he is in this term, shown on his profile
  return json({ ...profile, ...(posts ? { posts } : {}), currentClass: await currentClassOf(student._id) });
}

/**---------------------------------------------------------------
 * @desc    update one student
 * @route   /api/v1/student/profile/:id
 * @method  PUT
 * @access  private (only student himself)
 ----------------------------------------------------------------*/
export async function updateOneStudent({ request, params }) {
  const body = await readJson(request);
  const { error } = validateUpdateStudent(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  if (body.password) {
    const salt = await bcrypt.genSalt(10);
    body.password = await bcrypt.hash(body.password, salt);
  }
  const updatedStudent = await StudentModel.findByIdAndUpdate(
    params.id,
    {
      $set: {
        studentname: body.studentname,
        password: body.password,
        bio: body.bio,
        phone: body.phone,
        category1: body.category1,
        category2: body.category2,
      },
    },
    { returnDocument: "after" }
  )
    .select("-password")
    .populate("posts");
  return json({ ...updatedStudent.toJSON(), currentClass: await currentClassOf(updatedStudent._id) });
}

/**---------------------------------------------------------------
 * @desc    profile photo upload
 * @route   /api/v1/student/profile/photoupload
 * @method  POST
 * @access  private (only logged in student)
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
  // 3-get the student from DB
  const student = await StudentModel.findById(auth.id);
  // 4-delete the old profile photo if exist
  if (student.profilePhoto.publicId !== null) {
    await cloudinaryRemove(student.profilePhoto);
  }
  // 5-change the profilephoto field in the DB
  student.profilePhoto = toStoredFile(result);
  await student.save();
  // 6-send response to client
  return json({
    message: "your profile photo uploaded successfully",
    profilePhoto: student.profilePhoto,
  });
}

/**---------------------------------------------------------------
 * @desc    delete student account
 * @route   /api/v1/student/profile/:id
 * @method  DELETE
 * @access  private (only admin or student himself)
 ----------------------------------------------------------------*/
export async function deleteStudentAccount({ params }) {
  // 1-get the student from DB
  const student = await StudentModel.findById(params.id);
  if (!student) {
    return json({ message: "student not found" }, 404);
  }
  // 2-delete the profile picture from cloudinary
  if (student.profilePhoto.publicId !== null) {
    await cloudinaryRemove(student.profilePhoto);
  }
  // 3-delete student comments (his answers are kept for his teachers, as before)
  await CommentModel.deleteMany({ student: student._id });
  await ActivityModel.deleteMany({ student: student._id });
  await NotificationModel.deleteMany({ kind: "student", recipient: student._id });
  await LectureViewModel.deleteMany({ student: student._id });
  await LessonProgressModel.deleteMany({ student: student._id });
  await QuizAttemptModel.deleteMany({ student: student._id });
  await CertificateModel.deleteMany({ student: student._id });
  // take him out of his classes, courses and attendance lists
  await ClassGroupModel.updateMany({ students: student._id }, { $pull: { students: student._id } });
  await CourseModel.updateMany({ students: student._id }, { $pull: { students: student._id } });
  await ClassSessionModel.updateMany({ "records.student": student._id }, { $pull: { records: { student: student._id } } });
  // his report card notes, and the link from his parents' accounts
  await ReportCommentModel.deleteMany({ student: student._id });
  await ParentModel.updateMany({ children: student._id }, { $pull: { children: student._id } });
  // his wallet: purchases (otherwise they'd block deleting those courses), history, transfer requests
  const payments = await PaymentRequestModel.find({ student: student._id }).select("screenshot").lean();
  for (const p of payments) await cloudinaryRemove(p.screenshot).catch(() => null);
  await PaymentRequestModel.deleteMany({ student: student._id });
  await PurchaseModel.deleteMany({ student: student._id });
  await WalletTransactionModel.deleteMany({ student: student._id });
  // his tuition invoices and their receipts
  await ReceiptModel.deleteMany({ student: student._id });
  await InvoiceModel.deleteMany({ student: student._id });
  // 4-delete the student himself
  await StudentModel.findByIdAndDelete(params.id);
  // 5-send a response to the client
  return json({ message: "your profile has been deleted" });
}

/**---------------------------------------------------------------
 * @desc    the browsers/phones a student logged in from
 * @route   /api/v1/student/devices/:id
 * @method  GET
 * @access  private (the student himself or admin)
 ----------------------------------------------------------------*/
export async function getStudentDevices({ params }) {
  const student = await StudentModel.findById(params.id).select("+devices");
  if (!student) {
    return json({ message: "student not found" }, 404);
  }
  return json({ devices: student.devices, max: MAX_DEVICES });
}

/**---------------------------------------------------------------
 * @desc    sign a student out of one device (?device=id) or all of them,
 *          so they can log in from a new phone
 * @route   /api/v1/student/devices/:id
 * @method  DELETE
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function resetStudentDevices({ request, params, auth: admin }) {
  const student = await StudentModel.findById(params.id).select("+devices");
  if (!student) {
    return json({ message: "student not found" }, 404);
  }
  const one = request.nextUrl.searchParams.get("device");
  student.devices = one ? student.devices.filter((d) => d.deviceId !== one) : [];
  await student.save();
  await logActivity(student._id, "deviceReset", null, { deviceId: one ?? "", by: admin?.id ?? null });
  return json({ message: "devices reset", devices: student.devices, max: MAX_DEVICES });
}

/**---------------------------------------------------------------
 * @desc    suspend a student account ({ suspended: true, reason }) or lift it
 *          ({ suspended: false }); suspending also signs it out of every device
 * @route   /api/v1/student/suspend/:id
 * @method  PUT
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function suspendStudent({ request, params, auth: admin }) {
  const { error, value } = validateSuspend(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const student = await StudentModel.findById(params.id).select("+devices");
  if (!student) return json({ message: "student not found" }, 404);
  if (value.suspended) {
    student.suspended = { at: new Date(), reason: value.reason, by: admin.id };
    student.devices = [];
  } else {
    student.suspended = null;
  }
  await student.save();
  forgetSuspension(student._id);
  await logActivity(student._id, value.suspended ? "suspended" : "unsuspended", null, { by: admin.id });
  return json({
    message: value.suspended ? "account suspended" : "account active again",
    suspended: student.suspended,
  });
}
