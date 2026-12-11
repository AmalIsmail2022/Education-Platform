import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";
import jwt from "jsonwebtoken";

const studentSchema = new mongoose.Schema(
  {
    studentname: {
      type: String,
      required: [true, "name required"],
      trim: true,
      unique: [true, "name must be unique"],
      minlength: [3, "too short username"],
      maxlength: [30, "too long username"],
    },
    slug: {
      type: String,
      lowercase: true,
    },
    email: {
      type: String,
      required: [true, "email required"],
      trim: true,
      unique: [true, "email must be unique"],
      minlength: [3, "too short email"],
      maxlength: [30, "too long email"],
    },
    password: {
      type: String,
      required: [true, "password required"],
      trim: true,
      minlength: [8, "too short password"],
      maxlength: [100, "too long password"],
    },
    category1: {
      type: String,
      required: true,
      trim: true,
    },
    category2: {
      type: String,
      required: true,
      trim: true,
    },
    // used for recharge codes, Vodafone Cash and the video watermark (later phases)
    phone: {
      type: String,
      trim: true,
    },
    profilePhoto: {
      type: Object,
      default: {
        url: "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png",
        publicId: null,
      },
    },
    bio: String,
    isAdmin: {
      type: Boolean,
      default: false,
    },
    isAccountVerified: {
      type: Boolean,
      default: false,
    },
    // forgot password: sha256 of the emailed token, never sent back to clients
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    // private key of the calendar feed (/api/v1/calendar/ics?key=)
    calendarKey: { type: String, select: false, index: true, sparse: true },
    // whole EGP; changed only with atomic $inc in services/walletService.js
    walletBalance: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },
    // phase 13: a suspended account can't log in or use the site until the admin lifts it
    suspended: {
      type: {
        _id: false,
        at: Date,
        reason: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
      default: null,
    },
    // browsers/phones this account logged in from (limit: MAX_DEVICES in lib/device.js)
    devices: {
      type: [
        {
          _id: false,
          deviceId: String,
          label: String,
          firstSeen: Date,
          lastSeen: Date,
        },
      ],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// populate posts that belong to this student when he get his profile
studentSchema.virtual("posts", {
  ref: "PostStudent",
  foreignField: "student",
  localField: "_id",
});

// generate student token; `kind` keeps it from working on teacher routes and
// `dev` ties it to the browser it was issued to (see lib/auth.js)
studentSchema.methods.generateStudentToken = function (deviceId) {
  return jwt.sign(
    {
      id: this._id,
      isAdmin: false,
      kind: "student",
      dev: deviceId,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

export const StudentModel =
  registerModel("Student", studentSchema);

// Egyptian mobile numbers: 010 / 011 / 012 / 015 + 8 digits
const phone = Joi.string()
  .trim()
  .pattern(/^01[0125][0-9]{8}$/)
  .messages({ "string.pattern.base": "phone must be an Egyptian mobile number like 01012345678" });

export function validateRegisterStudent(obj) {
  const schema = Joi.object({
    studentname: Joi.string().trim().min(3).max(30).required(),
    email: Joi.string().trim().min(3).max(30).required().email(),
    password: Joi.string().trim().min(8).max(100).required(),
    phone: phone.required(),
    category1: Joi.string().trim().required(),
    category2: Joi.string().trim().required(),
  });
  return schema.validate(obj);
}

export function validateLoginStudent(obj) {
  const schema = Joi.object({
    email: Joi.string().trim().min(3).max(30).required().email(),
    password: Joi.string().trim().min(8).max(100).required(),
  });
  return schema.validate(obj);
}

export function validateUpdateStudent(obj) {
  const schema = Joi.object({
    studentname: Joi.string().trim().min(3).max(30),
    password: Joi.string().trim().min(8).max(100),
    bio: Joi.string().allow(""),
    phone,
    category1: Joi.string().trim(),
    category2: Joi.string().trim(),
  });
  return schema.validate(obj);
}
