import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// a course: ordered lectures (Post) by one teacher. Students get in by
// enrolling (free courses now, paid ones in phase 6) or through its class.
const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 3000,
    },
    // Arabic title/description for the Arabic site (empty = show the English ones)
    titleAr: { type: String, trim: true, maxlength: 120, default: "" },
    descriptionAr: { type: String, trim: true, maxlength: 3000, default: "" },
    // subject title (CategoryModel)
    category: {
      type: String,
      required: true,
      trim: true,
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    cover: {
      type: Object,
      default: { url: "", publicId: null },
    },
    // EGP; 0 = free
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    // lectures open one after the other: the next one only when the previous
    // is completed and its homework handed in (see courseAccess.sequenceBlocker)
    sequential: {
      type: Boolean,
      default: false,
    },
    // how long a bought course (or a lecture bought alone) stays open, in days;
    // 0 = for ever. Renewing buys another period (services/purchaseService.js)
    accessDays: {
      type: Number,
      default: 0,
      min: 0,
      max: 3650,
    },
    // how the course's report card mark is made (percent; the two add up to 100)
    gradeWeights: {
      assignments: { type: Number, default: 60, min: 0, max: 100 },
      quizzes: { type: Number, default: 40, min: 0, max: 100 },
    },
    // every student of this class can open the course
    classGroup: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClassGroup",
      default: null,
    },
    // enrolled students
    students: [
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

courseSchema.virtual("lessons", {
  ref: "Post",
  foreignField: "course",
  localField: "_id",
});

export const CourseModel = registerModel("Course", courseSchema);

const objectId = Joi.string().hex().length(24);
const courseFields = {
  title: Joi.string().trim().min(3).max(120),
  description: Joi.string().trim().min(10).max(3000),
  titleAr: Joi.string().trim().allow("").max(120).label("Arabic title"),
  descriptionAr: Joi.string().trim().allow("").max(3000).label("Arabic description"),
  category: Joi.string().trim(),
  price: Joi.number().integer().min(0).max(100000),
  classGroup: objectId.allow(null, "").label("class"),
  sequential: Joi.boolean(),
  accessDays: Joi.number().integer().min(0).max(3650).label("access days"),
  gradeWeights: Joi.object({
    assignments: Joi.number().integer().min(0).max(100).required(),
    quizzes: Joi.number().integer().min(0).max(100).required(),
  })
    .custom((w, helpers) => (w.assignments + w.quizzes === 100 ? w : helpers.message("the grade weights must add up to 100")))
    .label("grade weights"),
};

export function validateCreateCourse(obj) {
  return Joi.object({
    ...courseFields,
    title: courseFields.title.required(),
    description: courseFields.description.required(),
    category: courseFields.category.required(),
  }).validate(obj);
}

export function validateUpdateCourse(obj) {
  // teacher: the admin gives the course to another teacher
  return Joi.object({ ...courseFields, teacher: objectId.label("teacher") }).validate(obj);
}
