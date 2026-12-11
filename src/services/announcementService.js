import { json, readJson } from "@/lib/http";
import { asPeople, notify } from "@/lib/notify";
import { AnnouncementModel, CourseModel, validateAnnouncement, validateUpdateAnnouncement } from "@/models";
import { courseAccess } from "./courseAccess";
import { rosterOf } from "./scheduleService";

// Course announcements (phase 12): the teacher, assistants or the admin post
// them; the course's students see them on the course page and get a notification.

async function courseFor(id, viewer) {
  const course = await CourseModel.findById(id).select("title teacher students classGroup").lean();
  if (!course) return { response: json({ message: "course not found" }, 404) };
  return { course, access: await courseAccess(course, viewer) };
}

const populated = (query) => query.populate("author", "username profilePhoto");

/**---------------------------------------------------------------
 * @desc    a course's announcements (pinned first, then newest)
 * @route   /api/v1/courses/announcements/:id
 * @method  GET
 * @access  private (the course's students, teacher, assistants, admin)
 ----------------------------------------------------------------*/
export async function listAnnouncements({ params, auth }) {
  const { course, access, response } = await courseFor(params.id, auth);
  if (response) return response;
  if (!access.canView) return json({ message: "join the course first" }, 403);
  const announcements = await populated(AnnouncementModel.find({ course: course._id }).sort({ pinned: -1, createdAt: -1 }).limit(100)).lean();
  return json({ announcements, canManage: access.canManage });
}

/**---------------------------------------------------------------
 * @desc    post an announcement { title, body, pinned }
 * @route   /api/v1/courses/announcements/:id
 * @method  POST
 * @access  private (the course's teacher, assistants, admin)
 ----------------------------------------------------------------*/
export async function createAnnouncement({ request, params, auth: user }) {
  const { error, value } = validateAnnouncement(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const { course, access, response } = await courseFor(params.id, user);
  if (response) return response;
  if (!access.canManage) return json({ message: "access denied, you are not allowed" }, 403);
  const announcement = await AnnouncementModel.create({ ...value, course: course._id, author: user.id });
  const students = await rosterOf(course);
  const notified = await notify(asPeople("student", students), {
    type: "announcement",
    data: { course: course.title, title: announcement.title },
    link: `/courses/${course._id}#announcements`,
  });
  const saved = await populated(AnnouncementModel.findById(announcement._id)).lean();
  return json({ message: "announcement posted", announcement: saved, notified }, 201);
}

async function managedAnnouncement(id, user) {
  const announcement = await AnnouncementModel.findById(id);
  if (!announcement) return { response: json({ message: "announcement not found" }, 404) };
  const course = await CourseModel.findById(announcement.course).select("teacher").lean();
  if (!course || !(await courseAccess(course, user)).canManage) {
    return { response: json({ message: "access denied, you are not allowed" }, 403) };
  }
  return { announcement };
}

/**---------------------------------------------------------------
 * @desc    change an announcement { title, body, pinned }
 * @route   /api/v1/announcements/:id
 * @method  PUT
 * @access  private (the course's teacher, assistants, admin)
 ----------------------------------------------------------------*/
export async function updateAnnouncement({ request, params, auth: user }) {
  const { error, value } = validateUpdateAnnouncement(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const { announcement, response } = await managedAnnouncement(params.id, user);
  if (response) return response;
  Object.assign(announcement, value);
  await announcement.save();
  const saved = await populated(AnnouncementModel.findById(announcement._id)).lean();
  return json({ message: "announcement saved", announcement: saved });
}

/**---------------------------------------------------------------
 * @desc    delete an announcement
 * @route   /api/v1/announcements/:id
 * @method  DELETE
 * @access  private (the course's teacher, assistants, admin)
 ----------------------------------------------------------------*/
export async function deleteAnnouncement({ params, auth: user }) {
  const { announcement, response } = await managedAnnouncement(params.id, user);
  if (response) return response;
  await announcement.deleteOne();
  return json({ message: "announcement deleted" });
}
