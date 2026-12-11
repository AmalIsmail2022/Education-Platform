import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

const postStudentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: [3, "too short title"],
      maxlength: [200, "too long title"],
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    // the lecture whose assignment this answers
    lesson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    file: {
      type: Object,
      default: {
        url: "",
        publicId: null,
      },
    },
    // the teacher's mark: { score, feedback, gradedBy, gradedAt } (score out of the lecture's assignment.maxScore)
    grade: {
      type: {
        _id: false,
        score: { type: Number, min: 0 },
        feedback: { type: String, trim: true, default: "" },
        gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        gradedAt: Date,
      },
      default: null,
    },
    // likes come from users (see toggleLike in postStudentService)
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// populate comment for this post
postStudentSchema.virtual("comments", {
  ref: "Studentcomment",
  foreignField: "postId",
  localField: "_id",
});

export const PostStudentModel =
  registerModel("PostStudent", postStudentSchema);

//  validation
export function validateCreatePostStudent(obj) {
  const schema = Joi.object({
    title: Joi.string().trim().min(3).max(200).required(),
    description: Joi.string().trim().min(10).required(),
    // the subject comes from the lecture
    lesson: Joi.string().hex().length(24).required().label("lesson"),
  });
  return schema.validate(obj);
}

export function validateUpdatePostStudent(obj) {
  const schema = Joi.object({
    title: Joi.string().trim().min(3).max(200),
    description: Joi.string().trim().min(10),
    category: Joi.string().trim(),
  });
  return schema.validate(obj);
}

export function validateGrade(obj) {
  return Joi.object({
    // null takes the grade back
    score: Joi.number().min(0).max(1000).allow(null).required(),
    feedback: Joi.string().trim().max(2000).allow(""),
  }).validate(obj);
}
