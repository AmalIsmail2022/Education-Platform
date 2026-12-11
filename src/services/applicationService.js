import crypto from "crypto";
import bcrypt from "bcryptjs";
import { json, readJson } from "@/lib/http";
import { appUrl, sendMail } from "@/lib/mailer";
import { ipOf, isBlocked, recordFailure } from "@/lib/rateLimit";
import {
  APPLICATION_STATUSES,
  ApplicationModel,
  CategoryModel,
  ClassGroupModel,
  StudentModel,
  TermModel,
  UserModel,
  validateAcceptApplication,
  validateApplication,
  validateApplicationUpdate,
  validateRejectApplication,
} from "@/models";

const MAX_PER_HOUR = 5; // applications from one IP address per hour
const WELCOME_LINK_DAYS = 7; // the "choose your password" link of an accepted student
const OPEN = ["new", "reviewing"];

const escape = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fullName = (a) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(" ");
const button = (link, label) =>
  `<p><a href="${link}" style="background:#5b4dff;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">${label}</a></p>`;

function populated(query) {
  return query.populate("wantedClass", "name").populate("student", "studentname email").populate("decidedBy", "username");
}

// emails must never stop the request: they are logged when sending fails
async function trySend(mail) {
  try {
    await sendMail(mail);
    return true;
  } catch (err) {
    console.error("email failed:", err.message);
    return false;
  }
}

/**---------------------------------------------------------------
 * @desc    what the public form offers: subjects + classes of the current term
 * @route   /api/v1/applications/options
 * @method  GET
 * @access  public
 ----------------------------------------------------------------*/
export async function applicationOptions() {
  const [subjects, term] = await Promise.all([
    CategoryModel.find().select("title").sort({ title: 1 }).lean(),
    TermModel.findOne({ isCurrent: true }).select("name").lean(),
  ]);
  const classes = term ? await ClassGroupModel.find({ term: term._id }).select("name").sort({ name: 1 }).lean() : [];
  return json({ subjects: subjects.map((s) => s.title), term, classes });
}

/**---------------------------------------------------------------
 * @desc    send an admission application (the public "register now" form)
 * @route   /api/v1/applications
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function createApplication({ request }) {
  const { error, value } = validateApplication(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const thanks = { message: "your application has been sent, we will contact you soon" };
  // the hidden "website" field is only filled in by bots: answer as usual, keep nothing
  if (value.website) return json(thanks, 201);

  const limitKey = [`apply-ip:${ipOf(request)}`];
  if (await isBlocked(limitKey, MAX_PER_HOUR)) {
    return json({ message: "too many applications from this network, try again in an hour" }, 429);
  }
  const email = value.email.toLowerCase();
  if (await ApplicationModel.exists({ email, status: { $in: OPEN } })) {
    return json({ message: "an application with this email is already waiting, we will contact you soon" }, 400);
  }
  if (await StudentModel.exists({ email: { $in: [value.email, email] } })) {
    return json({ message: "this email already has a student account, please log in" }, 400);
  }
  if (value.subjects.length && (await CategoryModel.countDocuments({ title: { $in: value.subjects } })) !== value.subjects.length) {
    return json({ message: "choose one of the academy subjects" }, 400);
  }
  if (value.wantedClass) {
    const term = await TermModel.findOne({ isCurrent: true }).select("_id").lean();
    if (!term || !(await ClassGroupModel.exists({ _id: value.wantedClass, term: term._id }))) {
      return json({ message: "class not found" }, 400);
    }
  }
  await recordFailure(limitKey);
  const { website: _honeypot, ...fields } = value;
  const application = await ApplicationModel.create({ ...fields, email, wantedClass: value.wantedClass || null });

  // tell the admins, and confirm to the applicant
  const admins = await UserModel.find({ isAdmin: true }).select("email").lean();
  const link = `${appUrl(request)}/admin-dashboard/applications/${application._id}`;
  const name = fullName(application);
  if (admins.length) {
    await trySend({
      to: admins.map((a) => a.email).join(","),
      subject: `New application: ${name}`,
      text: `${name} applied (${application.phone}, ${application.email}).\nSubjects: ${application.subjects.join(", ") || "-"}\n\n${application.message}\n\nOpen it: ${link}`,
      html: `<p><b>${escape(name)}</b> applied (${escape(application.phone)}, ${escape(application.email)}).</p><p>Subjects: ${escape(application.subjects.join(", ") || "-")}</p><p>${escape(application.message)}</p>${button(link, "Open the application")}`,
    });
  }
  await trySend({
    to: application.email,
    subject: "We received your application - Al-Manhaj",
    text: `Hello ${application.firstName},\n\nThank you for applying to Al-Manhaj. We will review your application and contact you soon.`,
    html: `<p>Hello ${escape(application.firstName)},</p><p>Thank you for applying to Al-Manhaj. We will review your application and contact you soon.</p>`,
  });
  return json(thanks, 201);
}

/**---------------------------------------------------------------
 * @desc    applications (?status=new|reviewing|accepted|rejected) + how many of each
 * @route   /api/v1/applications
 * @method  GET
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function listApplications({ request }) {
  const status = new URL(request.url).searchParams.get("status");
  const filter = APPLICATION_STATUSES.includes(status) ? { status } : {};
  const [applications, counts] = await Promise.all([
    populated(ApplicationModel.find(filter).sort({ createdAt: -1 }).limit(500)).lean(),
    ApplicationModel.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  return json({
    applications,
    counts: Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.n ?? 0])),
  });
}

/**---------------------------------------------------------------
 * @desc    one application
 * @route   /api/v1/applications/:id
 * @method  GET
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function getApplication({ params }) {
  const application = await populated(ApplicationModel.findById(params.id)).lean();
  if (!application) return json({ message: "application not found" }, 404);
  return json(application);
}

/**---------------------------------------------------------------
 * @desc    the admin's notes, or mark it "reviewing" (or back to "new")
 * @route   /api/v1/applications/:id
 * @method  PUT
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function updateApplication({ request, params }) {
  const { error, value } = validateApplicationUpdate(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const application = await ApplicationModel.findById(params.id);
  if (!application) return json({ message: "application not found" }, 404);
  if (value.status && !OPEN.includes(application.status)) {
    return json({ message: "this application was already decided" }, 400);
  }
  Object.assign(application, value);
  await application.save();
  return json({ message: "application updated", application: await populated(ApplicationModel.findById(params.id)).lean() });
}

/**---------------------------------------------------------------
 * @desc    accept: make the student account (no password yet), put them in
 *          the class, and email a link to choose a password
 *          { studentname, category1, category2, classGroup }
 * @route   /api/v1/applications/accept/:id
 * @method  POST
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function acceptApplication({ request, params, auth: admin }) {
  const { error, value } = validateAcceptApplication(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const application = await ApplicationModel.findById(params.id);
  if (!application) return json({ message: "application not found" }, 404);
  if (!OPEN.includes(application.status)) return json({ message: "this application was already decided" }, 400);
  if (await StudentModel.exists({ email: application.email })) {
    return json({ message: "this email already has a student account, please log in" }, 400);
  }
  if (await StudentModel.exists({ studentname: value.studentname })) {
    return json({ message: "this studentname is already taken" }, 400);
  }
  if ((await CategoryModel.countDocuments({ title: { $in: [value.category1, value.category2] } })) < new Set([value.category1, value.category2]).size) {
    return json({ message: "choose one of the academy subjects" }, 400);
  }
  const group = value.classGroup ? await ClassGroupModel.findById(value.classGroup).select("term").lean() : null;
  if (value.classGroup && !group) return json({ message: "class not found" }, 400);

  // nobody knows this password: the student sets their own from the emailed link
  const token = crypto.randomBytes(32).toString("hex");
  const student = await StudentModel.create({
    studentname: value.studentname,
    email: application.email,
    phone: application.phone,
    password: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10),
    category1: value.category1,
    category2: value.category2,
    isAccountVerified: true,
    resetPasswordToken: crypto.createHash("sha256").update(token).digest("hex"),
    resetPasswordExpires: new Date(Date.now() + WELCOME_LINK_DAYS * 24 * 3600 * 1000),
  });
  if (group) {
    // one class per term (a new student has none, but keep the rule in one shape)
    await ClassGroupModel.updateMany({ term: group.term, _id: { $ne: group._id }, students: student._id }, { $pull: { students: student._id } });
    await ClassGroupModel.updateOne({ _id: group._id }, { $addToSet: { students: student._id } });
  }
  application.status = "accepted";
  application.student = student._id;
  application.decidedBy = admin.id;
  application.decidedAt = new Date();
  await application.save();

  const link = `${appUrl(request)}/reset-password?token=${token}&kind=student`;
  const emailed = await trySend({
    to: application.email,
    subject: "Welcome to Al-Manhaj - choose your password",
    text: `Hello ${application.firstName},\n\nYour application was accepted. Your student account is ready (user name: ${student.studentname}).\nChoose your password with this link (valid for ${WELCOME_LINK_DAYS} days):\n${link}\n\nThen log in with your email: ${application.email}`,
    html: `<p>Hello ${escape(application.firstName)},</p><p>Your application was accepted. Your student account is ready (user name: <b>${escape(student.studentname)}</b>).</p><p>Choose your password with this button (valid for ${WELCOME_LINK_DAYS} days), then log in with your email ${escape(application.email)}.</p>${button(link, "Choose my password")}`,
  });
  return json({
    message: "application accepted, the student was emailed a link to choose a password",
    emailed,
    application: await populated(ApplicationModel.findById(params.id)).lean(),
  });
}

/**---------------------------------------------------------------
 * @desc    reject with a reason (emailed to the applicant)
 * @route   /api/v1/applications/reject/:id
 * @method  POST
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function rejectApplication({ request, params, auth: admin }) {
  const { error, value } = validateRejectApplication(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const application = await ApplicationModel.findById(params.id);
  if (!application) return json({ message: "application not found" }, 404);
  if (!OPEN.includes(application.status)) return json({ message: "this application was already decided" }, 400);
  application.status = "rejected";
  application.rejectReason = value.reason;
  application.decidedBy = admin.id;
  application.decidedAt = new Date();
  await application.save();
  const emailed = await trySend({
    to: application.email,
    subject: "Your application to Al-Manhaj",
    text: `Hello ${application.firstName},\n\nThank you for applying to Al-Manhaj. We're sorry, we can't accept your application:\n${value.reason}\n\nYou are welcome to contact us with any questions.`,
    html: `<p>Hello ${escape(application.firstName)},</p><p>Thank you for applying to Al-Manhaj. We're sorry, we can't accept your application:</p><blockquote>${escape(value.reason)}</blockquote><p>You are welcome to contact us with any questions.</p>`,
  });
  return json({
    message: "application rejected, the applicant was emailed the reason",
    emailed,
    application: await populated(ApplicationModel.findById(params.id)).lean(),
  });
}

/**---------------------------------------------------------------
 * @desc    delete an application (spam); an accepted student's account stays
 * @route   /api/v1/applications/:id
 * @method  DELETE
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function deleteApplication({ params }) {
  const application = await ApplicationModel.findByIdAndDelete(params.id);
  if (!application) return json({ message: "application not found" }, 404);
  return json({ message: "application deleted", applicationId: application._id });
}
