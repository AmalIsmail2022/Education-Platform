import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

const commentSchema = new mongoose.Schema(
  {
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    studentname: {
      type: String,
      required: true,
    },
    // answers to the question (phase 12): the course's teacher, assistants,
    // the admin, or the student who asked
    replies: [
      {
        author: {
          kind: { type: String, enum: ["user", "student"], required: true },
          id: { type: mongoose.Schema.Types.ObjectId, required: true },
          name: { type: String, required: true },
        },
        staff: { type: Boolean, default: false },
        text: { type: String, required: true, trim: true, maxlength: 2000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const CommentModel =
  registerModel("Comment", commentSchema);

//  validation
export function validateCreateComment(obj) {
  const schema = Joi.object({
    postId: Joi.string().required().label("post ID"),
    text: Joi.string().trim().required().label("text"),
  });
  return schema.validate(obj);
}

export function validateUpdateComment(obj) {
  const schema = Joi.object({
    text: Joi.string().trim().required(),
  });
  return schema.validate(obj);
}
