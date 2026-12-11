import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

export const APPLICATION_STATUSES = ["new", "reviewing", "accepted", "rejected"];

// an admission request sent from the public "register now" form (/contactus);
// accepting it makes the student account
const applicationSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 30 },
    middleName: { type: String, trim: true, maxlength: 30, default: "" },
    lastName: { type: String, required: true, trim: true, maxlength: 30 },
    city: { type: String, trim: true, maxlength: 60, default: "" },
    address: { type: String, trim: true, maxlength: 200, default: "" },
    phone: { type: String, required: true, trim: true },
    // same limit as a student account's email, so an accepted application always fits
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 30 },
    // subject titles (CategoryModel) the student wants
    subjects: { type: [String], default: [] },
    // the class asked for (current term), if any
    wantedClass: { type: mongoose.Schema.Types.ObjectId, ref: "ClassGroup", default: null },
    message: { type: String, trim: true, maxlength: 2000, default: "" },
    status: { type: String, enum: APPLICATION_STATUSES, default: "new", index: true },
    // only the admin sees these
    adminNotes: { type: String, trim: true, maxlength: 2000, default: "" },
    rejectReason: { type: String, trim: true, maxlength: 1000, default: "" },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

applicationSchema.index({ email: 1, status: 1 });

export const ApplicationModel = registerModel("Application", applicationSchema);

const objectId = Joi.string().hex().length(24);
const name = Joi.string().trim().min(2).max(30);

// the public form; `website` is the hidden honeypot field (checked by the service)
export function validateApplication(obj) {
  return Joi.object({
    firstName: name.required().label("first name"),
    middleName: Joi.string().trim().max(30).allow("").label("middle name"),
    lastName: name.required().label("last name"),
    city: Joi.string().trim().max(60).allow(""),
    address: Joi.string().trim().max(200).allow(""),
    phone: Joi.string()
      .trim()
      .pattern(/^01[0125][0-9]{8}$/)
      .required()
      .messages({ "string.pattern.base": "phone must be an Egyptian mobile number like 01012345678" }),
    email: Joi.string().trim().max(30).email().required(),
    subjects: Joi.array().items(Joi.string().trim().max(60)).max(3).unique().default([]),
    wantedClass: objectId.allow(null, "").label("class"),
    message: Joi.string().trim().max(2000).allow(""),
    website: Joi.any(),
  }).validate(obj);
}

// the admin's notes and "reviewing" / back to "new" (accept and reject have their own routes)
export function validateApplicationUpdate(obj) {
  return Joi.object({
    status: Joi.string().valid("new", "reviewing"),
    adminNotes: Joi.string().trim().max(2000).allow(""),
  })
    .min(1)
    .validate(obj);
}

// the student account made from the application; the admin may change the
// name and pick the two subjects and the class
export function validateAcceptApplication(obj) {
  return Joi.object({
    studentname: Joi.string().trim().min(3).max(30).required(),
    category1: Joi.string().trim().required().label("subject 1"),
    category2: Joi.string().trim().required().label("subject 2"),
    classGroup: objectId.allow(null, "").label("class"),
  }).validate(obj);
}

export function validateRejectApplication(obj) {
  return Joi.object({
    reason: Joi.string().trim().min(3).max(1000).required(),
  }).validate(obj);
}
