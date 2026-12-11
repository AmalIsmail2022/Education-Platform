import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// a note on a student's report card for one term: from a course's teacher
// (course set), or the general note of the admin / homeroom teacher (course null)
const reportCommentSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    term: { type: mongoose.Schema.Types.ObjectId, ref: "Term", required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", default: null },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, trim: true, maxlength: 1000, required: true },
  },
  { timestamps: true }
);

reportCommentSchema.index({ student: 1, term: 1, course: 1 }, { unique: true });

export const ReportCommentModel = registerModel("ReportComment", reportCommentSchema);

// text "" removes the comment
export function validateReportComment(obj) {
  return Joi.object({
    term: Joi.string().hex().length(24).required(),
    course: Joi.string().hex().length(24).allow(null, "").default(null),
    text: Joi.string().trim().max(1000).allow("").required(),
  }).validate(obj);
}
