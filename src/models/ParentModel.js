import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";
import jwt from "jsonwebtoken";

// a parent (or guardian) account: made by the admin, who links it to the
// parent's children; parents only see their own children
const parentSchema = new mongoose.Schema(
  {
    parentname: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 40,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 60,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    children: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
      },
    ],
    // forgot password: sha256 of the emailed token, never sent back to clients
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

parentSchema.index({ children: 1 });

// `kind: "parent"` keeps the token from working on teacher and student routes (lib/auth.js)
parentSchema.methods.generateParentToken = function () {
  return jwt.sign({ id: this._id, isAdmin: false, kind: "parent" }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

export const ParentModel = registerModel("Parent", parentSchema);

const objectId = Joi.string().hex().length(24);
const parentFields = {
  parentname: Joi.string().trim().min(3).max(40).label("name"),
  email: Joi.string().trim().max(60).email(),
  phone: Joi.string()
    .trim()
    .pattern(/^01[0125][0-9]{8}$/)
    .allow("")
    .messages({ "string.pattern.base": "phone must be an Egyptian mobile number like 01012345678" }),
  password: Joi.string().trim().min(8).max(100),
  children: Joi.array().items(objectId.label("student")).max(10).unique(),
};

export function validateCreateParent(obj) {
  return Joi.object({
    ...parentFields,
    parentname: parentFields.parentname.required(),
    email: parentFields.email.required(),
    password: parentFields.password.required(),
  }).validate(obj);
}

export function validateUpdateParent(obj) {
  return Joi.object(parentFields).min(1).validate(obj);
}

export function validateLoginParent(obj) {
  return Joi.object({
    email: Joi.string().trim().max(60).email().required(),
    password: Joi.string().trim().min(8).max(100).required(),
  }).validate(obj);
}
