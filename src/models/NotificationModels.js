import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// Phase 12: notifications (the header bell), private conversations and course
// announcements. A person is { kind, id }: kind "user" (teacher, assistant,
// admin), "student" or "parent", the same kinds the login tokens carry.
export const PERSON_KINDS = ["user", "student", "parent"];
export const MODEL_OF_KIND = { user: "User", student: "Student", parent: "Parent" };

export const NOTIFICATION_TYPES = [
  "lecture", // a new lecture in one of the student's courses
  "announcement", // a course announcement
  "grade", // homework graded
  "absence", // marked absent
  "code", // wallet recharged with a code
  "paymentApproved",
  "paymentRejected",
  "paymentRequest", // (admins) a student sent a Vodafone Cash / InstaPay request
  "invoiceIssued",
  "invoiceDue", // an installment is due tomorrow
  "invoiceOverdue",
  "homeworkDue", // homework due within a day and not handed in
  "message", // a new private message
  "question", // (teachers) a student asked on a lecture
  "reply", // the teacher answered the student's question
  "digest", // (teachers) weekly list of students under 75% attendance
  "accessExpiring", // a bought course / lecture closes in a few days
];

// The text is not stored: the browser shows t(`notify.${type}`, data) in the
// reader's language. `key` makes the daily job idempotent (one reminder per
// installment / homework, however often it runs).
const notificationSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: PERSON_KINDS, required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    data: { type: Object, default: {} },
    link: { type: String, default: "" },
    key: { type: String, default: undefined },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false }
);

notificationSchema.index({ kind: 1, recipient: 1, createdAt: -1 });
notificationSchema.index({ kind: 1, recipient: 1, readAt: 1 });
notificationSchema.index({ kind: 1, recipient: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } });
// old notifications go away on their own after 120 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 120 * 24 * 3600 });

export const NotificationModel = registerModel("Notification", notificationSchema);

/* ---------- conversations ---------- */

const participantSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: PERSON_KINDS, required: true },
    id: { type: mongoose.Schema.Types.ObjectId, required: true },
    lastReadAt: { type: Date, default: null },
  },
  { _id: false }
);

// always two people; `pair` ("parent:…|user:…", sorted) keeps it to one
// conversation per pair
const conversationSchema = new mongoose.Schema(
  {
    pair: { type: String, required: true, unique: true },
    participants: { type: [participantSchema], required: true },
    lastMessage: {
      text: { type: String, default: "" },
      kind: { type: String, default: null },
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      at: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

conversationSchema.index({ "participants.kind": 1, "participants.id": 1, "lastMessage.at": -1 });

export const ConversationModel = registerModel("Conversation", conversationSchema);

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: {
      kind: { type: String, enum: PERSON_KINDS, required: true },
      id: { type: mongoose.Schema.Types.ObjectId, required: true },
    },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: -1 });

export const MessageModel = registerModel("Message", messageSchema);

/* ---------- course announcements ---------- */

const announcementSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const AnnouncementModel = registerModel("Announcement", announcementSchema);

/* ---------- validation ---------- */

const objectId = Joi.string().hex().length(24);
const messageText = Joi.string().trim().min(1).max(2000).required().label("message");

export function validateStartConversation(obj) {
  return Joi.object({
    to: Joi.object({ kind: Joi.string().valid(...PERSON_KINDS).required(), id: objectId.required() }).required(),
    text: messageText,
  }).validate(obj);
}

export function validateMessage(obj) {
  return Joi.object({ text: messageText }).validate(obj);
}

export function validateAnnouncement(obj) {
  return Joi.object({
    title: Joi.string().trim().min(3).max(120).required(),
    body: Joi.string().trim().min(3).max(3000).required(),
    pinned: Joi.boolean(),
  }).validate(obj);
}

export function validateUpdateAnnouncement(obj) {
  return Joi.object({
    title: Joi.string().trim().min(3).max(120),
    body: Joi.string().trim().min(3).max(3000),
    pinned: Joi.boolean(),
  })
    .min(1)
    .validate(obj);
}

export function validateReply(obj) {
  return Joi.object({ text: Joi.string().trim().min(1).max(2000).required().label("text") }).validate(obj);
}
