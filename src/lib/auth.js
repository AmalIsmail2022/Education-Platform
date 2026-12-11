import "server-only";
import jwt from "jsonwebtoken";
import { HttpError } from "@/lib/http";
import { deviceIdOf } from "@/lib/device";

// Users (teachers, assistants, admins) and students share one secret, so every
// token carries `kind` ("user" | "student") and an expiry; tokens without
// them (issued before logins expired) are refused and the person logs in again.
// Tokens are signed in models/userModel.js and models/StudentModel.js.

function readToken(request) {
  const authToken = request.headers.get("authorization");
  if (!authToken) {
    throw new HttpError(401, "no token provided, access denied");
  }
  let payload;
  try {
    payload = jwt.verify(authToken.split(" ")[1], process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, "invalid token, access denied");
  }
  if (!payload.exp || !payload.kind) {
    throw new HttpError(401, "invalid token, access denied");
  }
  // a student's token only works from the browser it was issued to, so
  // sharing the login token with a friend doesn't share the account
  if (payload.kind === "student" && (!payload.dev || payload.dev !== deviceIdOf(request))) {
    throw new HttpError(401, "invalid token, access denied");
  }
  return payload;
}

function decodeToken(request, kind) {
  const payload = readToken(request);
  if (payload.kind !== kind) {
    throw new HttpError(401, "invalid token, access denied");
  }
  return payload;
}

// the decoded token when one is sent, otherwise null (public pages that show more to some viewers)
export function optionalAuth(request) {
  if (!request.headers.get("authorization")) return null;
  try {
    return readToken(request);
  } catch {
    return null;
  }
}

export function verifyToken(request) {
  return decodeToken(request, "user");
}

export function verifyTokenAndAdmin(request) {
  const user = decodeToken(request, "user");
  if (!user.isAdmin) {
    throw new HttpError(403, "not allowed, only admin");
  }
  return user;
}

export function verifyTokenAndOnlyUser(request, params) {
  const user = decodeToken(request, "user");
  if (user.id !== params.id) {
    throw new HttpError(403, "not allowed, only user himself");
  }
  return user;
}

export function verifyTokenAdminOrUser(request, params) {
  const user = decodeToken(request, "user");
  if (user.id !== params.id && !user.isAdmin) {
    throw new HttpError(403, "not allowed, only user himself or admin");
  }
  return user;
}

export function verifyStudentToken(request) {
  return decodeToken(request, "student");
}

export function verifyTokenAndOnlyStudent(request, params) {
  const student = decodeToken(request, "student");
  if (student.id !== params.id) {
    throw new HttpError(403, "not allowed, only student himself");
  }
  return student;
}

// a student acting on their own things, or the admin (whose token is a "user" token)
export function verifyStudentOrAdminToken(request) {
  const payload = readToken(request);
  if (payload.kind === "student" || (payload.kind === "user" && payload.isAdmin)) {
    return payload;
  }
  throw new HttpError(401, "invalid token, access denied");
}

export function verifyTokenAdminOrStudent(request, params) {
  const payload = verifyStudentOrAdminToken(request);
  if (payload.kind === "student" && payload.id !== params.id) {
    throw new HttpError(403, "not allowed, only student himself or admin");
  }
  return payload;
}

export function verifyParentToken(request) {
  return decodeToken(request, "parent");
}

// anyone logged in (teacher, assistant, admin, student or parent); the service
// decides what each of them may see
export function verifyAnyToken(request) {
  return readToken(request);
}
