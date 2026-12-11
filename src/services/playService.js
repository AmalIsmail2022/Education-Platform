import jwt from "jsonwebtoken";
import { logActivity } from "@/lib/activity";
import { json, readJson } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import { deviceIdOf } from "@/lib/device";
import { LectureViewModel, PostModel, StudentModel } from "@/models";
import { courseAccess, lectureAccess } from "./courseAccess";

// Content protection (phase 5):
//  - browsers never get a lecture file's real (Cloudinary) address: they get
//    /api/v1/media/<token> links that expire after MEDIA_LINK_HOURS and only work
//    in the browser that asked for them (the token names the device, and a
//    cookie only that browser has must match it)
//  - each student's views of a lecture are counted; one view lasts
//    VIEW_WINDOW_HOURS, and the teacher can cap them per lecture (maxViews)
//  - students get their name and phone back to show as a moving watermark
const MEDIA_LINK_HOURS = 4;
export const VIEW_WINDOW_HOURS = Math.max(1, Number(process.env.VIEW_WINDOW_HOURS) || 2);
export const MEDIA_COOKIE = "media_device";
export const mediaSecret = () => `${process.env.JWT_SECRET}:media`;

const mediaLink = (postId, file, deviceId) =>
  `/api/v1/media/${jwt.sign({ p: String(postId), f: String(file), dev: deviceId }, mediaSecret(), {
    expiresIn: `${MEDIA_LINK_HOURS}h`,
  })}`;

const viewsOf = (post, view) => ({
  used: view?.count ?? 0,
  allowed: post.maxViews ? post.maxViews + (view?.extra ?? 0) : 0, // 0 = no limit
  windowHours: VIEW_WINDOW_HOURS,
});

// counts a view unless the student's last counted one is still running;
// returns { view } or { refused: views }
async function countView(post, studentId, deviceId) {
  const now = new Date();
  const windowStart = new Date(now - VIEW_WINDOW_HOURS * 3600 * 1000);
  let view = await LectureViewModel.findOne({ student: studentId, lesson: post._id });
  if (view?.lastCountedAt && view.lastCountedAt > windowStart) return { view };
  const { allowed } = viewsOf(post, view);
  if (allowed && (view?.count ?? 0) >= allowed) return { refused: viewsOf(post, view) };
  view = await LectureViewModel.findOneAndUpdate(
    { student: studentId, lesson: post._id },
    { $inc: { count: 1 }, $set: { lastCountedAt: now, lastDevice: deviceId } },
    { upsert: true, returnDocument: "after" }
  );
  return { view };
}

/**---------------------------------------------------------------
 * @desc    open a lecture's files: counts the view, returns short-lived
 *          media links and the watermark text
 * @route   /api/v1/posts/play/:id
 * @method  POST
 * @access  whoever may open the lecture (visitors too for free previews)
 ----------------------------------------------------------------*/
export async function playLecture({ request, params }) {
  const viewer = optionalAuth(request);
  const deviceId = deviceIdOf(request);
  if (!deviceId) {
    return json({ message: "reload the page and try again (no device id)" }, 400);
  }
  const post = await PostModel.findById(params.id)
    .select("course type image attachments isFreePreview maxViews")
    .populate("course", "teacher students classGroup")
    .lean();
  if (!post) {
    return json({ message: "post not found" }, 404);
  }
  const access = await lectureAccess(post, viewer);
  if (!access.canOpen) {
    return json({ message: "join the course first" }, 403);
  }

  let watermark = null;
  let views = null;
  if (viewer?.kind === "student") {
    // the admin may have signed this phone out after the student logged in
    const student = await StudentModel.findById(viewer.id).select("studentname phone +devices").lean();
    if (!student?.devices?.some((d) => d.deviceId === deviceId)) {
      return json({ message: "this device was signed out of your account, log in again" }, 401);
    }
    watermark = [student.studentname, student.phone].filter(Boolean).join(" · ");
    await logActivity(viewer.id, "play", request, { lesson: post._id });
    // free previews are open to everyone, so they aren't counted
    if (!post.isFreePreview) {
      const { view, refused } = await countView(post, viewer.id, deviceId);
      if (refused) {
        return json({ message: "you used all the views of this lecture", views: refused }, 403);
      }
      views = viewsOf(post, view);
    }
  }

  const response = json({
    media: { url: mediaLink(post._id, "main", deviceId), type: post.type },
    attachments: (post.attachments ?? []).map((a) => ({
      _id: a._id,
      url: mediaLink(post._id, a._id, deviceId),
      downloadable: a.downloadable,
    })),
    watermark,
    views,
  });
  // <video>/<iframe> can't send headers, so the media links check this cookie instead
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${MEDIA_COOKIE}=${deviceId}; Path=/api/v1/media; HttpOnly; SameSite=Strict; Max-Age=${MEDIA_LINK_HOURS * 3600}${secure}`
  );
  return response;
}

// the stored file behind a media token, cached for a minute (videos make many range requests)
const fileCache = new Map();
export async function mediaFile(postId, file) {
  const key = `${postId}:${file}`;
  const cached = fileCache.get(key);
  if (cached && cached.at > Date.now() - 60_000) return cached.value;
  const post = await PostModel.findById(postId).select("title image attachments").lean();
  let value = null;
  if (post && file === "main") {
    value = post.image?.url
      ? { url: post.image.url, mimeType: post.image.mimeType, title: post.title, downloadable: false }
      : null;
  } else if (post) {
    const a = post.attachments?.find((x) => String(x._id) === file);
    value = a?.file?.url
      ? { url: a.file.url, mimeType: a.file.mimeType, title: a.title, downloadable: a.downloadable }
      : null;
  }
  if (fileCache.size > 500) fileCache.clear();
  fileCache.set(key, { value, at: Date.now() });
  return value;
}

// the lecture with its course when the user may manage it, otherwise a response
async function managedLecture(id, user) {
  const post = await PostModel.findById(id).select("title maxViews course").populate("course", "teacher");
  if (!post) return { response: json({ message: "post not found" }, 404) };
  if (!(await courseAccess(post.course, user)).canManage) {
    return { response: json({ message: "access denied, you are not allowed" }, 403) };
  }
  return { post };
}

/**---------------------------------------------------------------
 * @desc    who watched a lecture and how many times
 * @route   /api/v1/posts/views/:id
 * @method  GET
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function getLectureViews({ params, auth: user }) {
  const { post, response } = await managedLecture(params.id, user);
  if (response) return response;
  const views = await LectureViewModel.find({ lesson: post._id })
    .sort({ lastCountedAt: -1 })
    .populate("student", "studentname profilePhoto")
    .lean();
  return json({
    maxViews: post.maxViews,
    windowHours: VIEW_WINDOW_HOURS,
    views: views.map((v) => ({ ...v, allowed: post.maxViews ? post.maxViews + v.extra : 0 })),
  });
}

/**---------------------------------------------------------------
 * @desc    give a student extra views of a lecture ({ student, extra })
 * @route   /api/v1/posts/views/:id
 * @method  PUT
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function setExtraViews({ request, params, auth: user }) {
  const { student, extra } = await readJson(request);
  // a plain id only (an object like { $ne: null } would match someone else's views)
  if (typeof student !== "string" || !/^[0-9a-f]{24}$/i.test(student)) {
    return json({ message: "invalid id" }, 400);
  }
  const n = Number(extra);
  if (!Number.isInteger(n) || n < 0 || n > 50) {
    return json({ message: "extra views must be a whole number from 0 to 50" }, 400);
  }
  const { post, response } = await managedLecture(params.id, user);
  if (response) return response;
  const view = await LectureViewModel.findOne({ lesson: post._id, student });
  if (!view) {
    return json({ message: "this student hasn't opened the lecture" }, 404);
  }
  view.extra = n;
  await view.save();
  return json({ message: "views updated", view: { ...view.toObject(), allowed: post.maxViews ? post.maxViews + n : 0 } });
}
