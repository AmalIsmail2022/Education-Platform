import jwt from "jsonwebtoken";
import { connection } from "next/server";
import { dbConnection } from "@/lib/db";
import { MEDIA_COOKIE, mediaFile, mediaSecret } from "@/services/playService";

const PASS_ON = ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"];
const fail = (status, message) => Response.json({ message }, { status });

// a filename for "download": the file's title plus the extension of its real address
function fileName(file) {
  const ext =
    new URL(file.url).pathname.match(/\.[a-z0-9]{2,5}$/i)?.[0] ??
    { "application/pdf": ".pdf", "video/mp4": ".mp4", "audio/mpeg": ".mp3" }[file.mimeType] ??
    "";
  const base = file.title.replace(/[^\p{L}\p{N} _.-]/gu, "").trim() || "file";
  return encodeURIComponent(base.endsWith(ext) ? base : base + ext);
}

/**---------------------------------------------------------------
 * @desc    stream a lecture file (video seeking works through Range)
 *          from Cloudinary, without the browser ever seeing its address
 * @route   /api/v1/media/:token   (?download=1 for downloadable files)
 * @method  GET
 * @access  the browser the link was made for, until the link expires
 ----------------------------------------------------------------*/
export async function GET(request, ctx) {
  await connection();
  const { token } = await ctx.params;
  let link;
  try {
    link = jwt.verify(token, mediaSecret());
  } catch {
    return fail(403, "this link expired, reload the lecture page");
  }
  if (request.cookies.get(MEDIA_COOKIE)?.value !== link.dev) {
    return fail(403, "this link only works in the browser that opened the lecture");
  }
  await dbConnection();
  const file = await mediaFile(link.p, link.f);
  if (!file) return fail(404, "file not found");

  const range = request.headers.get("range");
  let upstream;
  try {
    upstream = await fetch(file.url, { headers: range ? { Range: range } : {} });
  } catch {
    return fail(502, "could not load the file");
  }
  if (!upstream.ok) return fail(upstream.status === 416 ? 416 : 502, "could not load the file");

  const headers = new Headers();
  for (const name of PASS_ON) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (file.mimeType) headers.set("content-type", file.mimeType);
  const download = request.nextUrl.searchParams.get("download") === "1" && file.downloadable;
  headers.set("Content-Disposition", `${download ? "attachment" : "inline"}; filename*=UTF-8''${fileName(file)}`);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(upstream.body, { status: upstream.status, headers });
}
