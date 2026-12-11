import mongoose from "mongoose";
import { registerModel } from "./register.js";
import Joi from "joi";

// A lecture of a course. "Post" and the `image` field (the lecture's video,
// audio or PDF) keep their old names so existing code and data still fit.
const storedFile = {
  type: Object,
  default: { url: "", publicId: null },
};

const postSchema = new mongoose.Schema(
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
    // the teacher who published it
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    // position inside the course, 1 = first
    order: {
      type: Number,
      default: 1,
      min: 1,
    },
    type: {
      type: String,
      enum: ["video", "audio", "pdf"],
      default: "video",
    },
    // copied from the course, so subject lists keep working
    category: {
      type: String,
      required: true,
      trim: true,
    },
    image: storedFile,
    // anyone may open a free preview lecture
    isFreePreview: {
      type: Boolean,
      default: false,
    },
    // EGP to buy this lecture alone (0 = only with the course)
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    // how many times each student may open the video/audio/PDF; 0 = no limit
    maxViews: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    // parts of the video/audio: [{ time: seconds, title }]
    chapters: [
      {
        _id: false,
        time: { type: Number, min: 0 },
        title: { type: String, trim: true },
      },
    ],
    // extra files: worksheets, summaries, audio...
    attachments: [
      {
        title: { type: String, trim: true, required: true },
        file: storedFile,
        downloadable: { type: Boolean, default: true },
      },
    ],
    // homework for this lecture; students answer it with a PostStudent
    assignment: {
      instructions: { type: String, trim: true, default: "" },
      dueDate: { type: Date, default: null },
      // the full mark of the homework (answers are graded out of it)
      maxScore: { type: Number, default: 10, min: 1, max: 1000 },
    },
    // likes come from students (see toggleLike in postService)
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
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
postSchema.virtual("comments", {
  ref: "Comment",
  foreignField: "postId",
  localField: "_id",
});

export const PostModel =
  registerModel("Post", postSchema);

const lectureFields = {
  title: Joi.string().trim().min(3).max(200),
  description: Joi.string().trim().min(10),
  order: Joi.number().integer().min(1).max(1000),
  isFreePreview: Joi.boolean(),
  maxViews: Joi.number().integer().min(0).max(100),
  price: Joi.number().integer().min(0).max(100000),
  chapters: Joi.array()
    .items(Joi.object({ time: Joi.number().min(0).required(), title: Joi.string().trim().min(1).max(120).required() }))
    .max(100),
  assignmentInstructions: Joi.string().trim().max(3000).allow(""),
  dueDate: Joi.date().allow(null, ""),
  maxScore: Joi.number().integer().min(1).max(1000),
};

//  validation (multipart fields arrive as strings; Joi converts numbers and booleans)
export function validateCreatePost(obj) {
  return Joi.object({
    ...lectureFields,
    title: lectureFields.title.required(),
    description: lectureFields.description.required(),
    course: Joi.string().hex().length(24).required().label("course"),
    type: Joi.string().valid("video", "audio", "pdf").required(),
  }).validate(obj, { convert: true });
}

export function validateUpdatePost(obj) {
  return Joi.object(lectureFields).validate(obj, { convert: true });
}

// "05:30 Introduction" lines -> [{ time: 330, title: "Introduction" }]; null when a line is invalid
export function parseChapters(text = "") {
  const chapters = [];
  for (const line of String(text).split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})\s+(.+)$/);
    if (!m) return null;
    const [, h = 0, min, sec, title] = m;
    chapters.push({ time: Number(h) * 3600 + Number(min) * 60 + Number(sec), title });
  }
  return chapters.sort((a, b) => a.time - b.time);
}
