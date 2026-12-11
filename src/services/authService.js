import bcrypt from "bcryptjs";
import { json, readJson } from "@/lib/http";
import { UserModel, validateRegisterUser, validateLoginUser } from "@/models";
import { clearFailures, ipOf, isBlocked, recordFailure } from "@/lib/rateLimit";

/**---------------------------------------------------------------
 * @desc    register new user
 * @route   /api/v1/auth/register
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function registerUser({ request }) {
  const body = await readJson(request);
  const { error } = validateRegisterUser(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  let user = await UserModel.findOne({ email: body.email });
  if (user) {
    return json({ message: "user already existing" }, 400);
  }
  const salt = await bcrypt.genSalt(10);
  const hashPassword = await bcrypt.hash(body.password, salt);
  user = new UserModel({
    username: body.username,
    email: body.email,
    password: hashPassword,
  });
  await user.save();
  // @todo - sending email(verify account)

  return json(
    { message: "you registered successfully, the admin will review your account before you can log in" },
    201
  );
}

/**---------------------------------------------------------------
 * @desc    login user
 * @route   /api/v1/auth/login
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function loginUser({ request }) {
  const body = await readJson(request);
  const { error } = validateLoginUser(body);
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  // 10 wrong passwords per hour lock the account for the hour, 30 lock the IP
  const limitKeys = [`login:user:${String(body.email).trim().toLowerCase()}`, `login-ip:${ipOf(request)}`];
  if (await isBlocked(limitKeys.slice(0, 1), 10) || await isBlocked(limitKeys.slice(1), 30)) {
    return json({ message: "too many wrong passwords, try again in an hour or reset your password" }, 429);
  }
  const user = await UserModel.findOne({ email: body.email });
  const isPasswordMatch = user ? await bcrypt.compare(body.password, user.password) : false;
  if (!isPasswordMatch) {
    await recordFailure(limitKeys);
    return json({ message: "invalid email or password" }, 400);
  }
  await clearFailures(limitKeys.slice(0, 1));
  if (!user.isAdmin && !user.isApproved) {
    return json({ message: "your account is waiting for the admin's approval" }, 403);
  }

  // @todo - sending email(verify account if not verified)
  const token = user.generateAuthToken();
  return json({
    _id: user._id,
    isAdmin: user.isAdmin,
    role: user.role,
    profilePhoto: user.profilePhoto,
    token,
    username: user.username,
  });
}
