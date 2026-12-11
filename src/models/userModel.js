import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";
import jwt from "jsonwebtoken";

const userSchema = new mongoose.Schema(
  {
    username: {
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
    // new teachers wait for the admin before they can log in
    isApproved: {
      type: Boolean,
      default: false,
    },
    // assistants help one teacher (grading, codes, payments) but don't publish lessons
    role: {
      type: String,
      enum: ["teacher", "assistant"],
      default: "teacher",
    },
    assistantOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // forgot password: sha256 of the emailed token, never sent back to clients
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    // private key of the calendar feed (/api/v1/calendar/ics?key=)
    calendarKey: { type: String, select: false, index: true, sparse: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// populate posts that belong to this user when he get his profile
userSchema.virtual("posts", {
  ref: "Post",
  foreignField: "user",
  localField: "_id",
});

// generate auth token; `kind` keeps it from working on student routes (see lib/auth.js)
userSchema.methods.generateAuthToken = function () {
  return jwt.sign(
    {
      id: this._id,
      isAdmin: this.isAdmin,
      role: this.role,
      kind: "user",
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

export const UserModel =
  registerModel("User", userSchema);

export function validateRegisterUser(obj) {
  const schema = Joi.object({
    username: Joi.string().trim().min(3).max(30).required(),
    email: Joi.string().trim().min(3).max(30).required().email(),
    password: Joi.string().trim().min(8).max(100).required(),
  });
  return schema.validate(obj);
}

export function validateLoginUser(obj) {
  const schema = Joi.object({
    email: Joi.string().trim().min(3).max(30).required().email(),
    password: Joi.string().trim().min(8).max(100).required(),
  });
  return schema.validate(obj);
}

export function validateUpdateUser(obj) {
  const schema = Joi.object({
    username: Joi.string().trim().min(3).max(30),
    password: Joi.string().trim().min(8).max(100),
    bio: Joi.string().allow(""),
  });
  return schema.validate(obj);
}

// admin turns a teacher into an assistant of another teacher, or back
export function validateUserRole(obj) {
  const schema = Joi.object({
    role: Joi.string().valid("teacher", "assistant").required(),
    assistantOf: Joi.when("role", {
      is: "assistant",
      then: Joi.string().hex().length(24).required().label("teacher"),
      otherwise: Joi.forbidden(),
    }),
  });
  return schema.validate(obj);
}
