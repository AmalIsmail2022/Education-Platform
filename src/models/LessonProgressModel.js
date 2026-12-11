import mongoose from "mongoose";
import { registerModel } from "./register.js";

// a lecture a student finished (the video ended, or they pressed "mark as completed")
const lessonProgressSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    lesson: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  },
  { timestamps: true }
);
lessonProgressSchema.index({ student: 1, lesson: 1 }, { unique: true });

export const LessonProgressModel = registerModel("LessonProgress", lessonProgressSchema);
