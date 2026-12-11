import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// a school term, e.g. "2026/2027 - Term 1"; exactly one is the current term
const termSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      minlength: 2,
      maxlength: 60,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    isCurrent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// the classes of this term
termSchema.virtual("classes", {
  ref: "ClassGroup",
  foreignField: "term",
  localField: "_id",
});

export const TermModel = registerModel("Term", termSchema);

const termFields = {
  name: Joi.string().trim().min(2).max(60),
  startDate: Joi.date(),
  endDate: Joi.date().greater(Joi.ref("startDate")).messages({
    "date.greater": "the term must end after it starts",
  }),
  isCurrent: Joi.boolean(),
};

export function validateCreateTerm(obj) {
  return Joi.object({
    ...termFields,
    name: termFields.name.required(),
    startDate: termFields.startDate.required(),
    endDate: termFields.endDate.required(),
  }).validate(obj);
}

// both dates are sent together so the end can be checked against the start
export function validateUpdateTerm(obj) {
  return Joi.object({
    name: termFields.name,
    startDate: termFields.startDate.required(),
    endDate: termFields.endDate.required(),
  }).validate(obj);
}
