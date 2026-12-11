import mongoose from "mongoose";
import { registerModel } from "./register.js";

// How many times a student opened a lecture's video/audio/PDF.
// One "view" covers VIEW_WINDOW_HOURS of watching (see services/playService.js),
// so reloading the page or seeking doesn't use up views.
const lectureViewSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    lesson: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
    count: { type: Number, default: 0, min: 0 },
    // views the teacher gave on top of the lecture's limit
    extra: { type: Number, default: 0, min: 0 },
    lastCountedAt: { type: Date, default: null },
    lastDevice: { type: String, default: null },
  },
  { timestamps: true }
);
lectureViewSchema.index({ student: 1, lesson: 1 }, { unique: true });

export const LectureViewModel = registerModel("LectureView", lectureViewSchema);
