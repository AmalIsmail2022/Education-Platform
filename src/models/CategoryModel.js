import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    // the subject's name on the Arabic site (empty = the English title)
    titleAr: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

export const CategoryModel =
  registerModel("Category", categorySchema);

//  validation
export function validateCreateCategory(obj) {
  const schema = Joi.object({
    title: Joi.string().trim().required().label("title"),
    titleAr: Joi.string().trim().allow("").max(60).label("Arabic title"),
  });
  return schema.validate(obj);
}
