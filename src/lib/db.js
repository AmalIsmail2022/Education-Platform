import "server-only";
import mongoose from "mongoose";

// reuse one connection across hot reloads in dev and across requests in prod
const cached = (globalThis.mongooseConnection ??= { promise: null });

export function dbConnection() {
  if (!cached.promise) {
    cached.promise = mongoose.connect(process.env.DB_URI).catch((err) => {
      cached.promise = null;
      throw err;
    });
  }
  return cached.promise;
}
