import "server-only";
import { ActivityModel, StudentModel } from "@/models";
import { HttpError } from "@/lib/http";
import { deviceIdOf, deviceLabel } from "@/lib/device";
import { ipOf } from "@/lib/rateLimit";

// Phase 13. Records what a student account did and from where. Logging must
// never break the request it describes, so errors are only printed.
export async function logActivity(studentId, event, request, extra = {}) {
  try {
    await ActivityModel.create({
      student: studentId,
      event,
      ip: request ? ipOf(request) : "",
      deviceId: request ? (deviceIdOf(request) ?? "") : "",
      label: request ? deviceLabel(request.headers.get("user-agent") ?? "") : "",
      ...extra,
    });
  } catch (err) {
    console.error("activity log failed:", err.message);
  }
}

/* ---------- suspended accounts ---------- */

// Every student request checks this (lib/http.js route), so a suspension
// works at once even for tokens issued before it. Answers are cached for a few
// seconds per student to spare the database.
const CACHE_MS = 15 * 1000;
const cache = new Map();

export function forgetSuspension(studentId) {
  cache.delete(String(studentId));
}

export async function assertNotSuspended(studentId) {
  const key = String(studentId);
  const hit = cache.get(key);
  let suspended;
  if (hit && hit.at > Date.now() - CACHE_MS) {
    suspended = hit.suspended;
  } else {
    const student = await StudentModel.findById(key).select("suspended").lean();
    suspended = !!student?.suspended;
    if (cache.size > 5000) cache.clear();
    cache.set(key, { suspended, at: Date.now() });
  }
  // "signed out" makes the browser drop the saved login (StoreProvider)
  if (suspended) throw new HttpError(401, "this account was suspended and signed out, contact the academy");
}
