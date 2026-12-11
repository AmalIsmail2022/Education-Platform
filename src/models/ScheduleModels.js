import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// Phase 7: the weekly timetable of a class, and the dated sessions (live or
// in the classroom) whose attendance is taken.
const { ObjectId } = mongoose.Schema.Types;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/; // "08:30", in the academy's time zone (lib/time.js)

// "Grade 10-B has Physics every Sunday 09:00-10:30 in room 4"
const timetableSlotSchema = new mongoose.Schema(
  {
    classGroup: { type: ObjectId, ref: "ClassGroup", required: true, index: true },
    course: { type: ObjectId, ref: "Course", required: true, index: true },
    dayOfWeek: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday
    startTime: { type: String, match: TIME, required: true },
    endTime: { type: String, match: TIME, required: true },
    room: { type: String, trim: true, default: "" },
    meetingLink: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);
export const TimetableSlotModel = registerModel("TimetableSlot", timetableSlotSchema);

export const ATTENDANCE = ["present", "late", "absent", "excused"];

// one dated session of a course, with its attendance
const classSessionSchema = new mongoose.Schema(
  {
    course: { type: ObjectId, ref: "Course", required: true, index: true },
    title: { type: String, trim: true, required: true, maxlength: 120 },
    startsAt: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, min: 5, max: 600, default: 60 },
    room: { type: String, trim: true, default: "" },
    meetingLink: { type: String, trim: true, default: "" },
    // made by "create this week's sessions from the timetable"
    slot: { type: ObjectId, ref: "TimetableSlot", default: null },
    // students check themselves in with this code while it is open
    checkInCode: { type: String, default: null, select: false },
    checkInOpen: { type: Boolean, default: false },
    // the recording, published afterwards as a lecture of the course
    recording: { type: ObjectId, ref: "Post", default: null },
    records: [
      {
        _id: false,
        student: { type: ObjectId, ref: "Student", required: true },
        status: { type: String, enum: ATTENDANCE, required: true },
        // null = the student checked in with the code; a teacher's mark always wins
        markedBy: { type: ObjectId, ref: "User", default: null },
        markedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);
// "from the timetable" never makes the same session twice
classSessionSchema.index({ slot: 1, startsAt: 1 }, { unique: true, partialFilterExpression: { slot: { $type: "objectId" } } });
export const ClassSessionModel = registerModel("ClassSession", classSessionSchema);

const objectId = Joi.string().hex().length(24);
const link = Joi.string().trim().uri({ scheme: ["http", "https"] }).max(500).allow("");

export function validateSlot(obj) {
  return Joi.object({
    classGroup: objectId.required().label("class"),
    course: objectId.required().label("course"),
    dayOfWeek: Joi.number().integer().min(0).max(6).required(),
    startTime: Joi.string().pattern(TIME).required(),
    endTime: Joi.string().pattern(TIME).required(),
    room: Joi.string().trim().max(60).allow(""),
    meetingLink: link,
  }).validate(obj);
}

const sessionFields = {
  title: Joi.string().trim().min(2).max(120),
  startsAt: Joi.date(),
  durationMinutes: Joi.number().integer().min(5).max(600),
  room: Joi.string().trim().max(60).allow(""),
  meetingLink: link,
  recording: objectId.allow(null, "").label("recording"),
};

export function validateCreateSession(obj) {
  return Joi.object({
    ...sessionFields,
    title: sessionFields.title.required(),
    startsAt: sessionFields.startsAt.required(),
  }).validate(obj);
}

export function validateUpdateSession(obj) {
  return Joi.object(sessionFields).validate(obj);
}

export function validateRoster(obj) {
  return Joi.object({
    records: Joi.array()
      .items(Joi.object({ student: objectId.required(), status: Joi.string().valid(...ATTENDANCE).required() }))
      .max(1000)
      .required(),
  }).validate(obj);
}
