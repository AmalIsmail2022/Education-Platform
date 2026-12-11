import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

const studentCommentSchema = new mongoose.Schema(
  {
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PostStudent",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    username: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

export const StudentCommentModel =
  registerModel("Studentcomment", studentCommentSchema);

//  validation
export function validateCreateStudentComment(obj) {
  const schema = Joi.object({
    postId: Joi.string().required().label("post ID"),
    text: Joi.string().trim().required().label("text"),
  });
  return schema.validate(obj);
}

export function validateUpdateStudentComment(obj) {
  const schema = Joi.object({
    text: Joi.string().trim().required(),
  });
  return schema.validate(obj);
}
