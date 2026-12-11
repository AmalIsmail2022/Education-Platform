import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// Phase 13: what a student account did and from where, to spot shared accounts
// (services/reportService.js "suspicious activity"). Kept 90 days.
export const ACTIVITY_EVENTS = [
  "login", // logged in (device known or newly added)
  "deviceLimit", // login refused: already on the maximum number of devices
  "play", // opened a lecture's video / audio / PDF
  "deviceReset", // the admin signed the account out of its devices
  "suspended",
  "unsuspended",
];

const activitySchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  event: { type: String, enum: ACTIVITY_EVENTS, required: true },
  ip: { type: String, default: "" },
  deviceId: { type: String, default: "" },
  label: { type: String, default: "" }, // "Chrome on Android"
  lesson: { type: mongoose.Schema.Types.ObjectId, ref: "Post", default: null },
  by: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  createdAt: { type: Date, default: Date.now, expires: 90 * 24 * 3600 },
});

activitySchema.index({ student: 1, createdAt: -1 });
activitySchema.index({ event: 1, createdAt: -1 });

export const ActivityModel = registerModel("Activity", activitySchema);

export function validateSuspend(obj) {
  return Joi.object({
    suspended: Joi.boolean().required(),
    reason: Joi.when("suspended", {
      is: true,
      then: Joi.string().trim().min(3).max(300).required(),
      otherwise: Joi.string().trim().max(300).allow(""),
    }),
  }).validate(obj);
}
