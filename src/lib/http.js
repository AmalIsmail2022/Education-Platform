import "server-only";
import mongoose from "mongoose";
import { connection } from "next/server";
import { dbConnection } from "@/lib/db";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status });
}

/**
 * Wraps a service function as a route handler, replacing the Express
 * middleware chain: validateObjectId -> auth -> service -> errorHandler.
 * The service receives { request, params, auth } where auth is the decoded
 * token payload returned by the optional authorize function.
 */
export function route(service, authorize) {
  return async (request, ctx) => {
    // API responses depend on the database, never prerender them; this
    // rejects during build-time prerendering, so keep it outside the try
    await connection();
    try {
      const params = ctx?.params ? await ctx.params : {};
      if (params.id !== undefined && !mongoose.Types.ObjectId.isValid(params.id)) {
        return json({ message: "invalid id" }, 400);
      }
      const auth = authorize ? authorize(request, params) : null;
      await dbConnection();
      // a suspended student is refused everywhere (phase 13; loaded lazily: lib/activity imports this file)
      if (auth?.kind === "student") {
        const { assertNotSuspended } = await import("@/lib/activity");
        await assertNotSuspended(auth.id);
      }
      return await service({ request, params, auth });
    } catch (err) {
      if (err instanceof HttpError) {
        return json({ message: err.message }, err.status);
      }
      // an id in the body or query that isn't an ObjectId
      if (err.name === "CastError" && err.kind === "ObjectId") {
        return json({ message: "invalid id" }, 400);
      }
      // unique index clash, e.g. registering with a username that is taken
      if (err.code === 11000) {
        const field = Object.keys(err.keyValue ?? {})[0] ?? "value";
        return json({ message: `this ${field} is already taken` }, 400);
      }
      console.error(err);
      return json(
        {
          message: err.message,
          stack: process.env.NODE_ENV === "production" ? null : err.stack,
        },
        500
      );
    }
  };
}

// JSON body, or {} when the body is empty or not JSON (like express.json())
export async function readJson(request) {
  try {
    return (await request.json()) ?? {};
  } catch {
    return {};
  }
}

// multipart body: text fields plus the single file under fileField (like multer .single())
export async function readForm(request, fileField, { maxSize } = {}) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return { fields: {}, file: null };
  }
  const fields = {};
  let file = null;
  for (const [key, value] of formData.entries()) {
    if (key === fileField) {
      if (typeof value !== "string" && value.size > 0) file = value;
    } else if (typeof value === "string") {
      fields[key] = value;
    }
  }
  if (file && maxSize && file.size > maxSize) {
    throw new HttpError(400, "file too large");
  }
  return { fields, file };
}
