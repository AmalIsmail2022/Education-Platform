import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// a class of students in one term, e.g. "Grade 10-A"; a student is in at most
// one class per term (enforced in services/classService.js)
const classGroupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    term: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Term",
      required: true,
    },
    // the teacher responsible for the class
    homeroomTeacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    students: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
      },
    ],
  },
  { timestamps: true }
);

// class names repeat across terms but not inside one term
classGroupSchema.index({ term: 1, name: 1 }, { unique: true });

export const ClassGroupModel =
  registerModel("ClassGroup", classGroupSchema);

const objectId = Joi.string().hex().length(24);

export function validateCreateClass(obj) {
  return Joi.object({
    name: Joi.string().trim().min(1).max(60).required(),
    term: objectId.required().label("term"),
    homeroomTeacher: objectId.allow(null, "").label("teacher"),
  }).validate(obj);
}

export function validateUpdateClass(obj) {
  return Joi.object({
    name: Joi.string().trim().min(1).max(60),
    homeroomTeacher: objectId.allow(null, "").label("teacher"),
  }).validate(obj);
}

// add or remove students: { add: [ids] } or { remove: [ids] }
export function validateClassStudents(obj) {
  return Joi.object({
    add: Joi.array().items(objectId).min(1),
    remove: Joi.array().items(objectId).min(1),
  })
    .xor("add", "remove")
    .validate(obj);
}
