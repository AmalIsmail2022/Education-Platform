import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// Phase 9: quizzes (after a lecture) and exams (for a course, with an open
// window), their attempts, and course certificates.
const { ObjectId } = mongoose.Schema.Types;

const questionSchema = new mongoose.Schema({
  text: { type: String, trim: true, required: true, maxlength: 2000 },
  // single: one right option · multi: several (all must be picked) · truefalse: options are True/False
  type: { type: String, enum: ["single", "multi", "truefalse"], default: "single" },
  options: [{ type: String, trim: true, maxlength: 500 }],
  // indexes of the right options; never sent to students before they submit
  correct: [{ type: Number, min: 0 }],
  points: { type: Number, min: 0.5, max: 100, default: 1 },
  // shown with the result
  explanation: { type: String, trim: true, default: "", maxlength: 2000 },
});

const quizSchema = new mongoose.Schema(
  {
    course: { type: ObjectId, ref: "Course", required: true, index: true },
    // a quiz belongs to a lecture; an exam may stand alone in the course
    lesson: { type: ObjectId, ref: "Post", default: null, index: true },
    kind: { type: String, enum: ["quiz", "exam"], default: "quiz" },
    title: { type: String, trim: true, required: true, maxlength: 150 },
    description: { type: String, trim: true, default: "", maxlength: 2000 },
    questions: [questionSchema],
    passPercent: { type: Number, min: 0, max: 100, default: 50 },
    timeLimitMinutes: { type: Number, min: 0, max: 600, default: 0 }, // 0 = no limit
    maxAttempts: { type: Number, min: 0, max: 50, default: 0 }, // 0 = unlimited
    shuffle: { type: Boolean, default: false },
    // show the right answers and explanations after submitting
    showAnswers: { type: Boolean, default: true },
    opensAt: { type: Date, default: null },
    closesAt: { type: Date, default: null },
    // students only see published quizzes
    published: { type: Boolean, default: false },
    createdBy: { type: ObjectId, ref: "User" },
  },
  { timestamps: true }
);
export const QuizModel = registerModel("Quiz", quizSchema);

const attemptSchema = new mongoose.Schema(
  {
    quiz: { type: ObjectId, ref: "Quiz", required: true, index: true },
    student: { type: ObjectId, ref: "Student", required: true, index: true },
    startedAt: { type: Date, default: Date.now },
    // null = no time limit
    deadline: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    // the order this student sees: [{ question, options: [original option indexes] }]
    layout: [{ _id: false, question: ObjectId, options: [Number] }],
    // picked options as ORIGINAL indexes; saved as the student goes (autosave)
    answers: [{ _id: false, question: ObjectId, selected: [Number] }],
    score: { type: Number, default: null },
    maxScore: { type: Number, default: null },
    percent: { type: Number, default: null },
    passed: { type: Boolean, default: null },
    // true when the time ran out and the server closed it
    autoSubmitted: { type: Boolean, default: false },
  },
  { timestamps: true }
);
export const QuizAttemptModel = registerModel("QuizAttempt", attemptSchema);

const certificateSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true }, // MNH-2026-7KQM4X (older ones ETA-)
    student: { type: ObjectId, ref: "Student", required: true },
    course: { type: ObjectId, ref: "Course", required: true },
    // copied at issue time, so the certificate stays as it was printed
    studentName: { type: String, required: true },
    courseTitle: { type: String, required: true },
    teacherName: { type: String, default: "" },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
certificateSchema.index({ student: 1, course: 1 }, { unique: true });
export const CertificateModel = registerModel("Certificate", certificateSchema);

/* ---------- validation ---------- */

const objectId = Joi.string().hex().length(24);
const question = Joi.object({
  _id: objectId,
  text: Joi.string().trim().min(1).max(2000).required(),
  type: Joi.string().valid("single", "multi", "truefalse").required(),
  options: Joi.array().items(Joi.string().trim().min(1).max(500)).min(2).max(8).required(),
  correct: Joi.array().items(Joi.number().integer().min(0)).min(1).required(),
  points: Joi.number().min(0.5).max(100).default(1),
  explanation: Joi.string().trim().max(2000).allow(""),
});
const quizFields = {
  lesson: objectId.allow(null, "").label("lecture"),
  kind: Joi.string().valid("quiz", "exam"),
  title: Joi.string().trim().min(2).max(150),
  description: Joi.string().trim().max(2000).allow(""),
  questions: Joi.array().items(question).max(200),
  passPercent: Joi.number().integer().min(0).max(100),
  timeLimitMinutes: Joi.number().integer().min(0).max(600),
  maxAttempts: Joi.number().integer().min(0).max(50),
  shuffle: Joi.boolean(),
  showAnswers: Joi.boolean(),
  opensAt: Joi.date().allow(null, ""),
  closesAt: Joi.date().allow(null, ""),
  published: Joi.boolean(),
};

export function validateCreateQuiz(obj) {
  return Joi.object({ ...quizFields, course: objectId.required().label("course"), title: quizFields.title.required() }).validate(obj);
}
export function validateUpdateQuiz(obj) {
  return Joi.object(quizFields).validate(obj);
}

// options and right answers must fit together; returns { message, question } or null
// (the message stays fixed so it can be translated; question is the 1-based number)
export function checkQuestions(questions = []) {
  for (const [i, q] of questions.entries()) {
    const fail = (message) => ({ message, question: i + 1 });
    if (q.type === "truefalse" && q.options.length !== 2) return fail("a true/false question needs exactly 2 options");
    if (q.correct.some((c) => c >= q.options.length)) return fail("the right answer must be one of the question's options");
    if (q.type !== "multi" && q.correct.length !== 1) return fail("choose exactly one right answer");
    if (new Set(q.correct).size !== q.correct.length) return fail("a right answer is repeated");
  }
  return null;
}
