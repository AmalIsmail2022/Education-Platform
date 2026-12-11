import { randomInt, randomBytes } from "crypto";
import { json, readJson } from "@/lib/http";
import { optionalAuth } from "@/lib/auth";
import { appUrl } from "@/lib/mailer";
import { notifyFamilies } from "@/lib/notify";
import { minutesOf, weekDays, zonedDate } from "@/lib/time";
import {
  ClassGroupModel,
  ClassSessionModel,
  CourseModel,
  PostModel,
  RedeemFailureModel,
  StudentModel,
  TermModel,
  TimetableSlotModel,
  UserModel,
  validateCreateSession,
  validateRoster,
  validateSlot,
  validateUpdateSession,
} from "@/models";
import { classIdsOf, courseAccess, sameId } from "./courseAccess";

const LATE_AFTER_MINUTES = 15; // checking in later than this marks the student "late"
const EARLY_MINUTES = 15; // check-in opens this long before the start
const MAX_WRONG_CHECKINS = 5;
const PUBLIC_STUDENT = "studentname profilePhoto";

/* ---------- helpers ---------- */

// the students a course's attendance is about: enrolled + its class
export async function rosterOf(course) {
  const group = course.classGroup ? await ClassGroupModel.findById(course.classGroup).select("students").lean() : null;
  const ids = [...new Set([...(course.students ?? []), ...(group?.students ?? [])].map(String))];
  return StudentModel.find({ _id: { $in: ids } }).select(PUBLIC_STUDENT).sort({ studentname: 1 }).lean();
}

// present/late/absent/excused of one student over past sessions (no record = absent)
// a session counts for a student once it has ended, or as soon as he has a mark
// in it (a session still running doesn't make anyone "absent" yet)
export const countsFor = (session, studentId, now = Date.now()) =>
  session.records?.some((r) => sameId(r.student, studentId)) ||
  new Date(session.startsAt).getTime() + (session.durationMinutes ?? 60) * 60000 < now;

export function attendanceStats(allSessions, studentId) {
  const sessions = allSessions.filter((s) => countsFor(s, studentId));
  const stats = { present: 0, late: 0, absent: 0, excused: 0, total: sessions.length };
  for (const s of sessions) {
    const record = s.records?.find((r) => sameId(r.student, studentId));
    stats[record?.status ?? "absent"]++;
  }
  const counted = stats.total - stats.excused;
  stats.percent = counted > 0 ? Math.round(((stats.present + stats.late) / counted) * 100) : null;
  return stats;
}

// the session and its course when the user may take its attendance, otherwise a response
async function managedSession(id, user, select = "") {
  const session = await ClassSessionModel.findById(id).select(select);
  if (!session) return { response: json({ message: "session not found" }, 404) };
  const course = await CourseModel.findById(session.course).lean();
  if (!(await courseAccess(course, user)).canManage) {
    return { response: json({ message: "access denied, you are not allowed" }, 403) };
  }
  return { session, course };
}

async function managedCourse(id, user) {
  const course = await CourseModel.findById(id).lean();
  if (!course) return { response: json({ message: "course not found" }, 404) };
  if (!(await courseAccess(course, user)).canManage) {
    return { response: json({ message: "access denied, you are not allowed" }, 403) };
  }
  return { course };
}

// the courses whose sessions belong in someone's timetable / calendar
export async function courseIdsOf(viewer) {
  if (viewer.kind === "student") {
    const classIds = [...(await classIdsOf(viewer.id))];
    const courses = await CourseModel.find({ $or: [{ students: viewer.id }, { classGroup: { $in: classIds } }] })
      .select("_id")
      .lean();
    return courses.map((c) => c._id);
  }
  if (viewer.isAdmin) return (await CourseModel.find().select("_id").lean()).map((c) => c._id);
  const me = await UserModel.findById(viewer.id).select("role assistantOf").lean();
  const teacher = me?.role === "assistant" ? me.assistantOf : viewer.id;
  return (await CourseModel.find({ teacher }).select("_id").lean()).map((c) => c._id);
}

const overlaps = (a, b) => minutesOf(a.startTime) < minutesOf(b.endTime) && minutesOf(b.startTime) < minutesOf(a.endTime);

/* ---------- timetable ---------- */

/**---------------------------------------------------------------
 * @desc    a class's weekly timetable (?class=id)
 * @route   /api/v1/timetable
 * @method  GET
 * @access  private (teachers, assistants, admin)
 ----------------------------------------------------------------*/
export async function listSlots({ request }) {
  const classGroup = request.nextUrl.searchParams.get("class");
  if (!classGroup) return json({ message: "choose a class" }, 400);
  const slots = await TimetableSlotModel.find({ classGroup })
    .sort({ dayOfWeek: 1, startTime: 1 })
    .populate({ path: "course", select: "title teacher", populate: { path: "teacher", select: "username" } })
    .lean();
  return json(slots);
}

/**---------------------------------------------------------------
 * @desc    add a weekly slot; refuses clashes for the class and the teacher
 * @route   /api/v1/timetable
 * @method  POST
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function createSlot({ request }) {
  const { error, value } = validateSlot(await readJson(request));
  if (error) {
    return json({ message: error.details[0].message }, 400);
  }
  if (minutesOf(value.endTime) <= minutesOf(value.startTime)) {
    return json({ message: "the slot must end after it starts" }, 400);
  }
  const [group, course] = await Promise.all([
    ClassGroupModel.findById(value.classGroup).lean(),
    CourseModel.findById(value.course).select("title teacher").lean(),
  ]);
  if (!group) return json({ message: "class not found" }, 404);
  if (!course) return json({ message: "course not found" }, 404);

  const sameDay = await TimetableSlotModel.find({ dayOfWeek: value.dayOfWeek })
    .populate("course", "teacher")
    .lean();
  if (sameDay.some((s) => sameId(s.classGroup, group._id) && overlaps(s, value))) {
    return json({ message: "the class already has a lesson at this time" }, 400);
  }
  // the same teacher can't be in two classes of this term at once
  const termClasses = new Set(
    (await ClassGroupModel.find({ term: group.term }).select("_id").lean()).map((c) => String(c._id))
  );
  if (
    sameDay.some(
      (s) => termClasses.has(String(s.classGroup)) && sameId(s.course?.teacher, course.teacher) && overlaps(s, value)
    )
  ) {
    return json({ message: "the teacher already has a lesson at this time" }, 400);
  }
  const slot = await TimetableSlotModel.create(value);
  return json({ message: "slot added", slot }, 201);
}

/**---------------------------------------------------------------
 * @desc    remove a weekly slot (sessions already made stay)
 * @route   /api/v1/timetable/:id
 * @method  DELETE
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function deleteSlot({ params }) {
  const slot = await TimetableSlotModel.findByIdAndDelete(params.id);
  if (!slot) return json({ message: "slot not found" }, 404);
  return json({ message: "slot removed", slotId: slot._id });
}

/**---------------------------------------------------------------
 * @desc    my week: a student's class timetable, or a teacher's lessons
 * @route   /api/v1/timetable/me
 * @method  GET
 * @access  private (student or teacher)
 ----------------------------------------------------------------*/
export async function myTimetable({ request }) {
  const viewer = optionalAuth(request);
  if (!viewer) return json({ message: "no token provided, access denied" }, 401);
  let filter;
  if (viewer.kind === "student") {
    const term = await TermModel.findOne({ isCurrent: true }).select("_id").lean();
    const groups = await ClassGroupModel.find({ students: viewer.id, ...(term ? { term: term._id } : {}) })
      .select("_id")
      .lean();
    filter = { classGroup: { $in: groups.map((g) => g._id) } };
  } else {
    filter = { course: { $in: await courseIdsOf(viewer) } };
  }
  const slots = await TimetableSlotModel.find(filter)
    .sort({ dayOfWeek: 1, startTime: 1 })
    .populate({ path: "course", select: "title teacher", populate: { path: "teacher", select: "username" } })
    .populate("classGroup", "name")
    .lean();
  return json(slots);
}

/* ---------- sessions ---------- */

/**---------------------------------------------------------------
 * @desc    a course's sessions; students get their own attendance only
 * @route   /api/v1/courses/sessions/:id
 * @method  GET
 * @access  whoever can open the course
 ----------------------------------------------------------------*/
export async function listCourseSessions({ request, params }) {
  const viewer = optionalAuth(request);
  const course = await CourseModel.findById(params.id).lean();
  if (!course) return json({ message: "course not found" }, 404);
  const access = await courseAccess(course, viewer);
  if (!access.canView) return json({ message: "join the course first" }, 403);

  const sessions = await ClassSessionModel.find({ course: course._id })
    .sort({ startsAt: 1 })
    .populate("recording", "title")
    .lean();
  const list = sessions.map(({ records, ...s }) => {
    if (access.canManage) {
      const counts = Object.fromEntries(["present", "late", "absent", "excused"].map((k) => [k, records.filter((r) => r.status === k).length]));
      return { ...s, counts };
    }
    const mine = records.find((r) => sameId(r.student, viewer.id));
    return { ...s, myStatus: mine?.status ?? null };
  });
  const past = sessions.filter((s) => s.startsAt < new Date());
  return json({
    sessions: list,
    canManage: access.canManage,
    ...(viewer?.kind === "student" ? { myStats: attendanceStats(past, viewer.id) } : {}),
  });
}

/**---------------------------------------------------------------
 * @desc    add a one-off session
 * @route   /api/v1/courses/sessions/:id
 * @method  POST
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function createSession({ request, params, auth: user }) {
  const { error, value } = validateCreateSession(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const { course, response } = await managedCourse(params.id, user);
  if (response) return response;
  const session = await ClassSessionModel.create({ ...value, recording: null, course: course._id });
  return json({ message: "session added", session }, 201);
}

/**---------------------------------------------------------------
 * @desc    make this (or next) week's sessions from the timetable ({ week: "this" | "next" })
 * @route   /api/v1/courses/sessions/week/:id
 * @method  POST
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function createWeekSessions({ request, params, auth: user }) {
  const { week } = await readJson(request);
  const { course, response } = await managedCourse(params.id, user);
  if (response) return response;
  const slots = await TimetableSlotModel.find({ course: course._id }).populate("classGroup", "name").lean();
  if (!slots.length) return json({ message: "this course has no timetable slots" }, 400);

  const days = weekDays(new Date(Date.now() + (week === "next" ? 7 * 24 * 3600 * 1000 : 0)));
  let created = 0;
  for (const slot of slots) {
    const d = days[slot.dayOfWeek];
    const startsAt = zonedDate(d.year, d.monthIndex, d.day, slot.startTime);
    try {
      await ClassSessionModel.create({
        course: course._id,
        title: `${course.title} — ${slot.classGroup?.name ?? ""}`.trim(),
        startsAt,
        durationMinutes: minutesOf(slot.endTime) - minutesOf(slot.startTime),
        room: slot.room,
        meetingLink: slot.meetingLink,
        slot: slot._id,
      });
      created++;
    } catch (err) {
      if (err.code !== 11000) throw err; // already made earlier
    }
  }
  return json({ message: "sessions created from the timetable", created }, 201);
}

/**---------------------------------------------------------------
 * @desc    one session with its roster (every student of the course and their mark)
 * @route   /api/v1/sessions/:id
 * @method  GET
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function getSession({ params, auth: user }) {
  const { session, course, response } = await managedSession(params.id, user, "+checkInCode");
  if (response) return response;
  const students = await rosterOf(course);
  const recordOf = (id) => session.records.find((r) => sameId(r.student, id));
  const lectures = await PostModel.find({ course: course._id }).sort({ order: 1 }).select("title").lean();
  return json({
    session: { ...session.toObject(), records: undefined },
    course: { _id: course._id, title: course.title },
    lectures,
    roster: students.map((s) => {
      const r = recordOf(s._id);
      return { student: s, status: r?.status ?? null, self: r ? !r.markedBy : false, markedAt: r?.markedAt ?? null };
    }),
  });
}

/**---------------------------------------------------------------
 * @desc    change a session (title, time, link, room, recording)
 * @route   /api/v1/sessions/:id
 * @method  PUT
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function updateSession({ request, params, auth: user }) {
  const { error, value } = validateUpdateSession(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const { session, course, response } = await managedSession(params.id, user);
  if (response) return response;
  if (value.recording) {
    const lecture = await PostModel.exists({ _id: value.recording, course: course._id });
    if (!lecture) return json({ message: "choose a lecture of this course" }, 400);
  }
  for (const [k, v] of Object.entries(value)) session[k] = k === "recording" ? v || null : v;
  await session.save();
  return json({ message: "session updated" });
}

/**---------------------------------------------------------------
 * @desc    delete a session and its attendance
 * @route   /api/v1/sessions/:id
 * @method  DELETE
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function deleteSession({ params, auth: user }) {
  const { session, response } = await managedSession(params.id, user);
  if (response) return response;
  await session.deleteOne();
  return json({ message: "session deleted", sessionId: session._id });
}

/**---------------------------------------------------------------
 * @desc    save marks ({ records: [{ student, status }] }); they win over check-ins
 * @route   /api/v1/sessions/roster/:id
 * @method  PUT
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function saveRoster({ request, params, auth: user }) {
  const { error, value } = validateRoster(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const { session, course, response } = await managedSession(params.id, user);
  if (response) return response;
  const allowed = new Set((await rosterOf(course)).map((s) => String(s._id)));
  if (value.records.some((r) => !allowed.has(r.student))) {
    return json({ message: "some students aren't in this course" }, 400);
  }
  const now = new Date();
  const newlyAbsent = [];
  for (const { student, status } of value.records) {
    const existing = session.records.find((r) => sameId(r.student, student));
    if (status === "absent" && existing?.status !== "absent") newlyAbsent.push(student);
    if (existing) {
      if (existing.status !== status || !existing.markedBy) Object.assign(existing, { status, markedBy: user.id, markedAt: now });
    } else {
      session.records.push({ student, status, markedBy: user.id, markedAt: now });
    }
  }
  await session.save();
  // only for a session that has started: marking ahead of time isn't an absence yet
  if (newlyAbsent.length && new Date(session.startsAt) <= now) {
    await notifyFamilies(newlyAbsent, {
      type: "absence",
      data: { course: course.title, date: session.startsAt.toISOString() },
      link: "/my-attendance",
      key: `absent:${session._id}`,
      parentEmail: true,
    });
  }
  return json({ message: "attendance saved", saved: value.records.length });
}

/**---------------------------------------------------------------
 * @desc    open ({ open: true }, a new 6-digit code) or close check-in
 * @route   /api/v1/sessions/checkin-code/:id
 * @method  POST
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function toggleCheckIn({ request, params, auth: user }) {
  const { open } = await readJson(request);
  const { session, response } = await managedSession(params.id, user, "+checkInCode");
  if (response) return response;
  session.checkInOpen = !!open;
  session.checkInCode = open ? String(randomInt(0, 1_000_000)).padStart(6, "0") : null;
  await session.save();
  return json({ message: open ? "check-in opened" : "check-in closed", checkInOpen: session.checkInOpen, checkInCode: session.checkInCode });
}

/**---------------------------------------------------------------
 * @desc    a student checks in with the code the teacher shows ({ code })
 * @route   /api/v1/sessions/checkin/:id
 * @method  POST
 * @access  private (students of the course) — 5 wrong codes per session
 ----------------------------------------------------------------*/
export async function checkIn({ request, params, auth: student }) {
  const { code } = await readJson(request);
  const session = await ClassSessionModel.findById(params.id).select("+checkInCode");
  if (!session) return json({ message: "session not found" }, 404);
  const course = await CourseModel.findById(session.course).lean();
  if (!(await courseAccess(course, student)).canView) return json({ message: "join the course first" }, 403);

  const existing = session.records.find((r) => sameId(r.student, student.id));
  if (existing?.markedBy) {
    return json({ message: "your teacher already took your attendance", status: existing.status });
  }
  if (existing) return json({ message: "you already checked in", status: existing.status });

  const now = Date.now();
  const start = session.startsAt.getTime();
  const end = start + session.durationMinutes * 60000;
  if (!session.checkInOpen || now < start - EARLY_MINUTES * 60000 || now > end) {
    return json({ message: "check-in is closed for this session" }, 400);
  }
  const key = `checkin:${session._id}:${student.id}`;
  if ((await RedeemFailureModel.countDocuments({ key })) >= MAX_WRONG_CHECKINS) {
    return json({ message: "too many wrong codes, ask your teacher" }, 429);
  }
  if (String(code ?? "").trim() !== session.checkInCode) {
    await RedeemFailureModel.create({ key });
    return json({ message: "wrong check-in code" }, 400);
  }
  const status = now > start + LATE_AFTER_MINUTES * 60000 ? "late" : "present";
  // atomic: a second tap at the same moment doesn't add a second record
  const updated = await ClassSessionModel.updateOne(
    { _id: session._id, "records.student": { $ne: student.id } },
    { $push: { records: { student: student.id, status, markedBy: null, markedAt: new Date() } } }
  );
  if (!updated.modifiedCount) return json({ message: "you already checked in" });
  return json({ message: status === "late" ? "checked in, but late" : "checked in", status });
}

/* ---------- attendance ---------- */

/**---------------------------------------------------------------
 * @desc    my attendance in each course
 * @route   /api/v1/student/attendance
 * @method  GET
 * @access  private (student)
 ----------------------------------------------------------------*/
export async function myAttendance({ auth: student }) {
  const courseIds = await courseIdsOf(student);
  const [courses, sessions] = await Promise.all([
    CourseModel.find({ _id: { $in: courseIds } }).select("title").lean(),
    ClassSessionModel.find({ course: { $in: courseIds }, startsAt: { $lt: new Date() } }).sort({ startsAt: -1 }).lean(),
  ]);
  const result = courses
    .map((c) => {
      const mine = sessions.filter((s) => sameId(s.course, c._id) && countsFor(s, student.id));
      return {
        course: c,
        stats: attendanceStats(mine, student.id),
        sessions: mine.slice(0, 30).map((s) => ({
          _id: s._id,
          title: s.title,
          startsAt: s.startsAt,
          status: s.records.find((r) => sameId(r.student, student.id))?.status ?? "absent",
        })),
      };
    })
    .filter((x) => x.stats.total > 0);
  return json(result);
}

/**---------------------------------------------------------------
 * @desc    every student's attendance in a course
 * @route   /api/v1/courses/attendance/:id
 * @method  GET
 * @access  private (the course's teacher, his assistants, admin)
 ----------------------------------------------------------------*/
export async function courseAttendance({ params, auth: user }) {
  const { course, response } = await managedCourse(params.id, user);
  if (response) return response;
  const [students, sessions] = await Promise.all([
    rosterOf(course),
    ClassSessionModel.find({ course: course._id, startsAt: { $lt: new Date() } }).lean(),
  ]);
  const rows = students
    .map((s) => ({ student: s, stats: attendanceStats(sessions, s._id) }))
    .sort((a, b) => (a.stats.percent ?? 101) - (b.stats.percent ?? 101));
  return json({ course: { _id: course._id, title: course.title }, sessions: sessions.length, rows });
}

/* ---------- calendar ---------- */

async function calendarItems(viewer, from, to) {
  const courseIds = await courseIdsOf(viewer);
  const [sessions, lectures] = await Promise.all([
    ClassSessionModel.find({ course: { $in: courseIds }, startsAt: { $gte: from, $lt: to } })
      .select("title startsAt durationMinutes course meetingLink room")
      .populate("course", "title")
      .lean(),
    PostModel.find({ course: { $in: courseIds }, "assignment.dueDate": { $gte: from, $lt: to } })
      .select("title assignment.dueDate course")
      .populate("course", "title")
      .lean(),
  ]);
  return [
    ...sessions.map((s) => ({
      kind: "session",
      _id: s._id,
      title: s.title,
      course: s.course,
      startsAt: s.startsAt,
      endsAt: new Date(s.startsAt.getTime() + s.durationMinutes * 60000),
      meetingLink: s.meetingLink,
      room: s.room,
    })),
    ...lectures.map((l) => ({
      kind: "homework",
      _id: l._id,
      title: l.title,
      course: l.course,
      startsAt: l.assignment.dueDate,
      endsAt: l.assignment.dueDate,
    })),
  ].sort((a, b) => a.startsAt - b.startsAt);
}

/**---------------------------------------------------------------
 * @desc    my sessions and homework due dates (?from=&to=, at most 62 days)
 * @route   /api/v1/calendar
 * @method  GET
 * @access  private (student or teacher)
 ----------------------------------------------------------------*/
export async function getCalendar({ request }) {
  const viewer = optionalAuth(request);
  if (!viewer) return json({ message: "no token provided, access denied" }, 401);
  const { searchParams } = request.nextUrl;
  const from = new Date(searchParams.get("from") ?? Date.now());
  const to = new Date(searchParams.get("to") ?? from.getTime() + 31 * 24 * 3600 * 1000);
  if (isNaN(from) || isNaN(to) || to <= from || to - from > 62 * 24 * 3600 * 1000) {
    return json({ message: "choose a range of up to two months" }, 400);
  }
  return json(await calendarItems(viewer, from, to));
}

// the private key of someone's calendar feed (made on first use)
async function calendarKeyOf(viewer) {
  const Model = viewer.kind === "student" ? StudentModel : UserModel;
  const doc = await Model.findById(viewer.id).select("+calendarKey");
  if (!doc.calendarKey) {
    doc.calendarKey = randomBytes(24).toString("hex");
    await doc.save();
  }
  return doc.calendarKey;
}

/**---------------------------------------------------------------
 * @desc    the address of my calendar feed (for Google Calendar / iPhone)
 * @route   /api/v1/calendar/key
 * @method  GET
 * @access  private (student or teacher)
 ----------------------------------------------------------------*/
export async function getCalendarLink({ request }) {
  const viewer = optionalAuth(request);
  if (!viewer) return json({ message: "no token provided, access denied" }, 401);
  const key = await calendarKeyOf(viewer);
  const url = `${appUrl(request)}/api/v1/calendar/ics?key=${key}`;
  return json({ url, webcal: url.replace(/^https?:/, "webcal:") });
}

const icsDate = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s = "") => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

/**---------------------------------------------------------------
 * @desc    calendar feed (iCalendar) of the next 3 months; the key is the password
 * @route   /api/v1/calendar/ics?key=
 * @method  GET
 * @access  public with the key
 ----------------------------------------------------------------*/
export async function calendarFeed({ request }) {
  const key = request.nextUrl.searchParams.get("key") ?? "";
  if (!/^[0-9a-f]{48}$/.test(key)) return json({ message: "calendar not found" }, 404);
  const student = await StudentModel.findOne({ calendarKey: key }).select("_id").lean();
  const user = student ? null : await UserModel.findOne({ calendarKey: key }).select("_id isAdmin").lean();
  if (!student && !user) return json({ message: "calendar not found" }, 404);
  const viewer = student ? { kind: "student", id: String(student._id) } : { kind: "user", id: String(user._id), isAdmin: user.isAdmin };

  const from = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const items = await calendarItems(viewer, from, new Date(Date.now() + 90 * 24 * 3600 * 1000));
  const host = new URL(appUrl(request)).host;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Al-Manhaj//Timetable//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Al-Manhaj"];
  for (const item of items) {
    const end = item.kind === "homework" ? new Date(new Date(item.startsAt).getTime() + 30 * 60000) : item.endsAt;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${item.kind}-${item._id}@${host}`,
      `DTSTAMP:${icsDate(new Date())}`,
      `DTSTART:${icsDate(item.startsAt)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${icsText(item.kind === "homework" ? `Homework due: ${item.title}` : item.title)}`,
      `DESCRIPTION:${icsText([item.course?.title, item.meetingLink].filter(Boolean).join("\n"))}`,
      ...(item.room ? [`LOCATION:${icsText(item.room)}`] : []),
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300" },
  });
}
