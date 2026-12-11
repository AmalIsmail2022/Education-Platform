import { timingSafeEqual } from "crypto";
import { json } from "@/lib/http";
import { asPeople, notify, notifyFamilies } from "@/lib/notify";
import { weekDays } from "@/lib/time";
import { ClassSessionModel, CourseModel, InvoiceModel, PostModel, PostStudentModel, PurchaseModel, UserModel } from "@/models";
import { scheduleOf } from "./invoiceService";
import { attendanceStats, rosterOf } from "./scheduleService";

// The daily job (phase 12), called once a day by a scheduler (Vercel Cron,
// cron-job.org, Windows Task Scheduler + curl...) with the CRON_SECRET:
//   GET /api/v1/cron/daily   Authorization: Bearer <CRON_SECRET>   (or ?key=<CRON_SECRET>)
// Every reminder has a key, so running it twice (or every hour) never sends
// the same reminder twice.

const HOUR = 3600e3;
const SOON_HOURS = 36; // "due soon" = within the next day and a half
const LOW_ATTENDANCE = 75;

function authorized(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;
  const header = request.headers.get("authorization") ?? "";
  const sent = header.startsWith("Bearer ") ? header.slice(7) : (new URL(request.url).searchParams.get("key") ?? "");
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

// homework due soon that a student hasn't handed in
async function homeworkReminders(now) {
  const soon = new Date(now.getTime() + SOON_HOURS * HOUR);
  const lessons = await PostModel.find({
    "assignment.instructions": { $nin: [null, ""] },
    "assignment.dueDate": { $gt: now, $lte: soon },
  })
    .select("title course assignment")
    .lean();
  let sent = 0;
  for (const lesson of lessons) {
    const course = await CourseModel.findById(lesson.course).select("students classGroup").lean();
    if (!course) continue;
    const answered = new Set((await PostStudentModel.distinct("student", { lesson: lesson._id })).map(String));
    const missing = (await rosterOf(course)).filter((s) => !answered.has(String(s._id)));
    sent += await notify(asPeople("student", missing), {
      type: "homeworkDue",
      data: { lecture: lesson.title, date: lesson.assignment.dueDate.toISOString() },
      link: `/posts/details/${lesson._id}`,
      key: `homework:${lesson._id}`,
    });
  }
  return sent;
}

// installments due soon, and installments that became overdue
async function feeReminders(now) {
  const invoices = await InvoiceModel.find({ status: "open" }).select("student title total discount paid status installments").lean();
  let due = 0;
  let overdue = 0;
  for (const invoice of invoices) {
    const { installments } = scheduleOf(invoice, now.getTime());
    for (const [k, i] of installments.entries()) {
      if (i.remaining <= 0) continue;
      const when = new Date(i.dueDate).getTime();
      const base = { data: { title: invoice.title, amount: i.remaining, date: new Date(i.dueDate).toISOString() }, link: "/invoices", email: true };
      if (i.state === "overdue") {
        overdue += await notifyFamilies([invoice.student], { ...base, type: "invoiceOverdue", key: `fee-late:${invoice._id}:${k}` });
      } else if (when > now.getTime() - 24 * HOUR && when <= now.getTime() + SOON_HOURS * HOUR) {
        due += await notifyFamilies([invoice.student], { ...base, type: "invoiceDue", key: `fee-due:${invoice._id}:${k}` });
      }
    }
  }
  return { due, overdue };
}

// bought courses / lectures whose access ends within EXPIRY_DAYS
const EXPIRY_DAYS = 3;
async function expiryReminders(now) {
  const soon = new Date(now.getTime() + EXPIRY_DAYS * 24 * HOUR);
  const purchases = await PurchaseModel.find({ expiresAt: { $gt: now, $lte: soon } })
    .select("student kind course lesson expiresAt")
    .populate("course", "title")
    .populate("lesson", "title")
    .lean();
  let sent = 0;
  for (const p of purchases) {
    const title = p.kind === "course" ? p.course?.title : p.lesson?.title;
    if (!title) continue;
    sent += await notify([{ kind: "student", id: p.student }], {
      type: "accessExpiring",
      data: { title, date: new Date(p.expiresAt).toISOString() },
      link: p.kind === "course" ? `/courses/${p.course._id}` : `/posts/details/${p.lesson._id}`,
      // a renewal moves the end, so the next period gets its own reminder
      key: `expiry:${p._id}:${new Date(p.expiresAt).getTime()}`,
      email: true,
    });
  }
  return sent;
}

// once a week (Sunday-started weeks, Cairo time): each teacher's students under 75% attendance
async function weeklyDigest(now) {
  const { year, monthIndex, day } = weekDays(now)[0];
  const week = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const teachers = await UserModel.find({ role: { $ne: "assistant" }, isAdmin: { $ne: true } }).select("_id").lean();
  let sent = 0;
  for (const teacher of teachers) {
    const courses = await CourseModel.find({ teacher: teacher._id }).select("students classGroup").lean();
    if (!courses.length) continue;
    const sessions = await ClassSessionModel.find({ course: { $in: courses.map((c) => c._id) }, startsAt: { $lt: now } })
      .select("course records startsAt durationMinutes")
      .lean();
    const low = new Set();
    for (const c of courses) {
      const mine = sessions.filter((s) => String(s.course) === String(c._id));
      if (!mine.length) continue;
      for (const s of await rosterOf(c)) {
        const { percent } = attendanceStats(mine, s._id);
        if (percent !== null && percent < LOW_ATTENDANCE) low.add(String(s._id));
      }
    }
    if (!low.size) continue;
    const assistants = await UserModel.find({ role: "assistant", assistantOf: teacher._id }).distinct("_id");
    sent += await notify(asPeople("user", [teacher._id, ...assistants]), {
      type: "digest",
      data: { count: low.size },
      link: "/teacher-dashboard",
      key: `digest:${week}`,
      email: true,
    });
  }
  return { week, sent };
}

/**---------------------------------------------------------------
 * @desc    daily reminders: homework due, fees due / overdue, access ending, weekly attendance digest
 * @route   /api/v1/cron/daily
 * @method  GET
 * @access  the scheduler (CRON_SECRET)
 ----------------------------------------------------------------*/
export async function runDaily({ request }) {
  const ok = authorized(request);
  if (ok === null) return json({ message: "set CRON_SECRET to use the daily job" }, 503);
  if (!ok) return json({ message: "invalid token, access denied" }, 401);
  const now = new Date();
  const [homework, fees, digest, expiring] = await Promise.all([homeworkReminders(now), feeReminders(now), weeklyDigest(now), expiryReminders(now)]);
  return json({ message: "daily job done", ranAt: now, homework, fees, digest, expiring });
}
