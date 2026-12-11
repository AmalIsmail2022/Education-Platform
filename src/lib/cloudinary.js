import "server-only";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// lessons (posts) are videos; student answers and profile photos use "auto"
export const VIDEO = "video";
export const AUTO = "auto";
// PDFs and other documents: Cloudinary's free plan refuses to deliver PDFs
// stored as images ("deny or ACL failure"), but serves them as raw files
export const RAW = "raw";

// the Cloudinary type for a lecture file from its MIME type
export function resourceTypeOfFile(file) {
  const mime = file?.type ?? "";
  if (mime.startsWith("video/") || mime.startsWith("audio/")) return VIDEO;
  if (mime.startsWith("image/")) return "image";
  return RAW;
}

// cloudinary upload file (a web File from request.formData()).
// { private: true } uploads it as "authenticated": its address only works with
// Cloudinary's signature, and the app never sends that address to browsers
// (lecture files are streamed through /api/v1/media, see services/playService.js)
export async function cloudinaryUpload(file, resourceType, { private: isPrivate = false } = {}) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const options = { resource_type: resourceType, ...(isPrivate ? { type: "authenticated" } : {}) };
  try {
    return await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(options, (error, result) =>
          error ? reject(error) : resolve(result)
        )
        .end(buffer);
    });
  } catch (error) {
    console.log(error);
    throw new Error("internal server error (cloudinary)");
  }
}

// what gets stored in the DB for an uploaded file (the File, when given,
// records its MIME type: raw files come back from Cloudinary untyped)
export function toStoredFile(result, file) {
  return {
    ...(file?.type ? { mimeType: file.type } : {}),
    url: result.secure_url,
    publicId: result.public_id,
    resourceType: result.resource_type,
    deliveryType: result.type,
  };
}

// cloudinary remove file, using the resource type recorded at upload
// (records saved by the old Express server have none, hence the fallback)
export async function cloudinaryRemove(storedFile, fallbackType = "image") {
  // nothing on cloudinary to remove (e.g. seed data that links to outside files)
  if (!storedFile?.publicId) return null;
  try {
    return await cloudinary.uploader.destroy(storedFile.publicId, {
      resource_type: storedFile.resourceType ?? fallbackType,
      type: storedFile.deliveryType ?? "upload",
      invalidate: true,
    });
  } catch (error) {
    console.log(error);
    throw new Error("internal server error (cloudinary)");
  }
}
