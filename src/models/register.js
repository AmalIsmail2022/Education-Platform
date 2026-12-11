import mongoose from "mongoose";

// In development Next.js reloads a model file when it changes, but mongoose
// keeps the first model it was given; replace it so schema edits take effect
// without restarting the dev server. In production each file loads once.
export function registerModel(name, schema) {
  if (mongoose.models[name]) {
    if (process.env.NODE_ENV === "production") return mongoose.models[name];
    mongoose.deleteModel(name);
  }
  return mongoose.model(name, schema);
}
