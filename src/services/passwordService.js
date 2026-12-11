import crypto from "crypto";
import bcrypt from "bcryptjs";
import Joi from "joi";
import { json, readJson } from "@/lib/http";
import { sendMail, appUrl } from "@/lib/mailer";
import { UserModel, StudentModel, ParentModel } from "@/models";
import { isBlocked, recordFailure } from "@/lib/rateLimit";

const RESET_LINK_MINUTES = 60;
const models = { teacher: UserModel, student: StudentModel, parent: ParentModel };
const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

function validateForgot(obj) {
  return Joi.object({
    email: Joi.string().trim().email().required(),
    kind: Joi.string().valid("teacher", "student", "parent").required(),
  }).validate(obj);
}

function validateReset(obj) {
  return Joi.object({
    token: Joi.string().hex().length(64).required(),
    kind: Joi.string().valid("teacher", "student", "parent").required(),
    password: Joi.string().trim().min(8).max(100).required(),
  }).validate(obj);
}

/**---------------------------------------------------------------
 * @desc    email a password reset link
 * @route   /api/v1/auth/forgot-password
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function forgotPassword({ request }) {
  const body = await readJson(request);
  const { error } = validateForgot(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const generic = { message: "if this email is registered, a reset link has been sent to it" };
  // at most 3 reset emails per address per hour (same answer, so it reveals nothing)
  const limitKey = [`forgot:${body.kind}:${body.email.trim().toLowerCase()}`];
  if (await isBlocked(limitKey, 3)) return json(generic);
  await recordFailure(limitKey);
  const email = body.email.trim();
  // parent emails are stored lower-case
  const account = await models[body.kind].findOne({ email: body.kind === "parent" ? email.toLowerCase() : email });
  if (account) {
    const token = crypto.randomBytes(32).toString("hex");
    account.resetPasswordToken = hash(token);
    account.resetPasswordExpires = new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000);
    await account.save();

    const link = `${appUrl(request)}/reset-password?token=${token}&kind=${body.kind}`;
    const name = account.username ?? account.studentname ?? account.parentname;
    const safeName = name.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    await sendMail({
      to: account.email,
      subject: "Reset your Al-Manhaj password",
      text: `Hello ${name},\n\nOpen this link to choose a new password (valid for ${RESET_LINK_MINUTES} minutes):\n${link}\n\nIf you didn't ask for this, ignore this email.`,
      html: `<p>Hello ${safeName},</p><p>Click the button to choose a new password (valid for ${RESET_LINK_MINUTES} minutes):</p><p><a href="${link}" style="background:#5b4dff;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Reset password</a></p><p>If you didn't ask for this, ignore this email.</p>`,
    });
  }
  // same answer either way, so the form can't be used to find out who has an account
  return json(generic);
}

/**---------------------------------------------------------------
 * @desc    set a new password with the emailed token
 * @route   /api/v1/auth/reset-password
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function resetPassword({ request }) {
  const body = await readJson(request);
  const { error } = validateReset(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  const account = await models[body.kind].findOne({
    resetPasswordToken: hash(body.token),
    resetPasswordExpires: { $gt: new Date() },
  });
  if (!account) {
    return json({ message: "this reset link is invalid or has expired, please ask for a new one" }, 400);
  }
  account.password = await bcrypt.hash(body.password, 10);
  account.resetPasswordToken = undefined;
  account.resetPasswordExpires = undefined;
  await account.save();
  return json({ message: "your password has been changed, please log in" });
}
