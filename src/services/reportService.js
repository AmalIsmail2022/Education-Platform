import { json } from "@/lib/http";
import { csvResponse } from "@/lib/csv";
import { MAX_DEVICES } from "@/lib/device";
import {
  ActivityModel,
  ClassGroupModel,
  ClassSessionModel,
  CodeBatchModel,
  CourseModel,
  InvoiceModel,
  ParentModel,
  PaymentRequestModel,
  PostModel,
  PostStudentModel,
  PurchaseModel,
  QuizAttemptModel,
  QuizModel,
  ReceiptModel,
  RechargeCodeModel,
  StudentModel,
  UserModel,
} from "@/models";
import { scheduleOf } from "./invoiceService";
import { buildReportCard, pickTerm } from "./reportCardService";
import { attendanceStats, countsFor, rosterOf } from "./scheduleService";

// Phase 13: the admin's reports, CSV exports, at-risk students and suspicious
// account activity. Everything here is admin-only (see the route files).

const DAY = 24 * 3600 * 1000;
const AT_RISK = { attendance: 75, average: 50, missed: 2 };
// suspicious activity thresholds (env to tune them without code)
const IPS_PER_DAY = Number(process.env.SUSPICIOUS_IPS_PER_DAY) || 4;
const RESETS = Number(process.env.SUSPICIOUS_DEVICE_RESETS) || 2;
const TWO_PLACES_MINUTES = 15;

const mean = (xs) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const monthKey = (d) => new Date(d).toISOString().slice(0, 7);

async function termOrNull(request) {
  return (await pickTerm(request)) ?? null;
}

const inTerm = (term) => (term ? { $gte: new Date(term.startDate), $lte: new Date(term.endDate) } : null);

/**---------------------------------------------------------------
 * @desc    the reports page numbers (?term=id, default the current term)
 * @route   /api/v1/reports/overview
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function reportsOverview({ request }) {
  const term = await termOrNull(request);
  const now = new Date();
  const [students, teachers, parents, newStudents, courses, groups] = await Promise.all([
    StudentModel.countDocuments(),
    UserModel.countDocuments({ isAdmin: { $ne: true }, role: { $ne: "assistant" }, isApproved: { $ne: false } }),
    ParentModel.countDocuments(),
    StudentModel.countDocuments({ createdAt: { $gte: new Date(now - 30 * DAY) } }),
    CourseModel.find().select("title teacher students classGroup price").populate("teacher", "username").lean(),
    term ? ClassGroupModel.find({ term: term._id }).select("name students").sort({ name: 1 }).lean() : [],
  ]);
  const sessionDates = inTerm(term) ?? { $lte: now };

  // attendance per class: the average of its students over the class's courses
  const classes = [];
  for (const g of groups) {
    const classCourses = courses.filter((c) => String(c.classGroup) === String(g._id)).map((c) => c._id);
    const sessions = await ClassSessionModel.find({ course: { $in: classCourses }, startsAt: { ...sessionDates, $lt: now } })
      .select("records startsAt durationMinutes")
      .lean();
    const percents = g.students.map((s) => attendanceStats(sessions, s).percent).filter((p) => p !== null);
    classes.push({ _id: g._id, name: g.name, students: g.students.length, sessions: sessions.length, attendance: mean(percents) });
  }

  // per course: students, lectures, homework and quiz averages, completion
  const [lessons, answers, quizzes] = await Promise.all([
    PostModel.find({ course: { $in: courses.map((c) => c._id) } }).select("course assignment").lean(),
    PostStudentModel.find({ "grade.score": { $ne: null }, lesson: { $ne: null } }).select("lesson grade createdAt").lean(),
    QuizModel.find({ course: { $in: courses.map((c) => c._id) }, published: true }).select("course").lean(),
  ]);
  const attempts = await QuizAttemptModel.find({ quiz: { $in: quizzes.map((q) => q._id) }, submittedAt: { $ne: null } })
    .select("quiz percent submittedAt")
    .lean();
  const lessonById = new Map(lessons.map((l) => [String(l._id), l]));
  const courseRows = [];
  for (const c of courses) {
    const roster = await rosterOf(c);
    const graded = answers
      .filter((a) => String(lessonById.get(String(a.lesson))?.course) === String(c._id))
      .filter((a) => !term || (new Date(a.createdAt) >= new Date(term.startDate) && new Date(a.createdAt) <= new Date(term.endDate)))
      .map((a) => Math.round((a.grade.score / (lessonById.get(String(a.lesson)).assignment?.maxScore ?? 10)) * 100));
    const quizIds = new Set(quizzes.filter((q) => String(q.course) === String(c._id)).map((q) => String(q._id)));
    const quizPercents = attempts.filter((a) => quizIds.has(String(a.quiz))).map((a) => a.percent);
    courseRows.push({
      _id: c._id,
      title: c.title,
      teacher: c.teacher?.username ?? "",
      students: roster.length,
      lectures: lessons.filter((l) => String(l.course) === String(c._id)).length,
      homeworkAverage: mean(graded),
      quizAverage: mean(quizPercents),
    });
  }
  courseRows.sort((a, b) => b.students - a.students);

  // sales (courses and lectures bought with the wallet) and recharge codes
  const [purchases, codes, approved, pendingPayments] = await Promise.all([
    PurchaseModel.find().select("course lesson price createdAt").lean(),
    RechargeCodeModel.find().select("value usedBy cancelled expiresAt").lean(),
    PaymentRequestModel.find({ status: "approved" }).select("amount").lean(),
    PaymentRequestModel.countDocuments({ status: "pending" }),
  ]);
  const months = [];
  for (let k = 5; k >= 0; k--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1));
    months.push(monthKey(d));
  }
  const byMonth = months.map((m) => {
    const mine = purchases.filter((p) => monthKey(p.createdAt) === m);
    return { month: m, count: mine.length, total: sum(mine.map((p) => p.price)) };
  });
  const codeState = (c) =>
    c.usedBy ? "redeemed" : c.cancelled ? "cancelled" : c.expiresAt && new Date(c.expiresAt) < now ? "expired" : "unused";
  const codeStats = { total: codes.length, redeemed: 0, unused: 0, cancelled: 0, expired: 0, redeemedValue: 0, unusedValue: 0 };
  for (const c of codes) {
    const state = codeState(c);
    codeStats[state]++;
    if (state === "redeemed") codeStats.redeemedValue += c.value;
    if (state === "unused") codeStats.unusedValue += c.value;
  }

  // tuition per class of the term: due, collected, overdue
  const invoices = await InvoiceModel.find({ status: { $ne: "cancelled" }, ...(term ? { term: term._id } : {}) })
    .select("classGroup total discount paid status installments")
    .lean();
  const fees = groups.map((g) => {
    const mine = invoices.filter((i) => String(i.classGroup) === String(g._id));
    const schedules = mine.map((i) => scheduleOf(i));
    return {
      _id: g._id,
      name: g.name,
      invoices: mine.length,
      due: sum(schedules.map((s) => s.due)),
      collected: sum(mine.map((i) => i.paid)),
      overdue: sum(schedules.map((s) => s.overdueAmount)),
    };
  });

  return json({
    term: term ? { _id: term._id, name: term.name } : null,
    counts: { students, teachers, parents, courses: courses.length, newStudents },
    classes,
    courses: courseRows,
    sales: {
      count: purchases.length,
      total: sum(purchases.map((p) => p.price)),
      byMonth,
      walletTopUps: sum(approved.map((p) => p.amount)) + codeStats.redeemedValue,
      pendingPayments,
    },
    codes: codeStats,
    fees,
  });
}

/* ---------- at-risk students ---------- */

async function atRiskRows(term) {
  if (!term) return [];
  const groups = await ClassGroupModel.find({ term: term._id }).select("students").lean();
  const enrolled = await CourseModel.distinct("students");
  const ids = [...new Set([...groups.flatMap((g) => g.students), ...enrolled].map(String))];
  const students = await StudentModel.find({ _id: { $in: ids } }).select("studentname email phone profilePhoto").sort({ studentname: 1 }).lean();
  const rows = [];
  for (const s of students) {
    const card = await buildReportCard(s._id, term);
    const reasons = [];
    const lowCourses = card.courses.filter((c) => c.attendance.percent !== null && c.attendance.percent < AT_RISK.attendance);
    for (const c of lowCourses) reasons.push({ type: "attendance", course: c.course.title, value: c.attendance.percent });
    if (card.summary.average !== null && card.summary.average < AT_RISK.average) reasons.push({ type: "average", value: card.summary.average });
    const missed = sum(card.courses.map((c) => c.assignments.missed));
    if (missed >= AT_RISK.missed) reasons.push({ type: "missed", value: missed });
    if (!reasons.length) continue;
    rows.push({
      student: s,
      className: card.group?.name ?? "",
      average: card.summary.average,
      attendance: card.summary.attendance,
      missed,
      reasons,
    });
  }
  return rows.sort((a, b) => b.reasons.length - a.reasons.length);
}

/**---------------------------------------------------------------
 * @desc    students under 75% attendance (any course), under 50% average,
 *          or with 2+ missed homeworks this term (?term=id)
 * @route   /api/v1/reports/at-risk
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function atRiskStudents({ request }) {
  const term = await termOrNull(request);
  return json({ term: term ? { _id: term._id, name: term.name } : null, thresholds: AT_RISK, students: await atRiskRows(term) });
}

/* ---------- suspicious activity ---------- */

const cairoDay = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: process.env.APP_TIMEZONE || "Africa/Cairo" });

/**---------------------------------------------------------------
 * @desc    accounts that look shared (?days=7): hit the device limit, many
 *          IPs in one day, many device resets, watching from two places at once
 * @route   /api/v1/reports/suspicious
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function suspiciousActivity({ request }) {
  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get("days")) || 7, 1), 90);
  const since = new Date(Date.now() - days * DAY);
  const resetSince = new Date(Date.now() - Math.max(days, 30) * DAY);
  const [events, resets] = await Promise.all([
    ActivityModel.find({ createdAt: { $gte: since }, event: { $in: ["login", "play", "deviceLimit"] } })
      .select("student event ip deviceId createdAt")
      .sort({ createdAt: 1 })
      .lean(),
    ActivityModel.aggregate([
      { $match: { event: "deviceReset", createdAt: { $gte: resetSince } } },
      { $group: { _id: "$student", n: { $sum: 1 } } },
    ]),
  ]);
  const byStudent = new Map();
  for (const e of events) {
    const key = String(e.student);
    if (!byStudent.has(key)) byStudent.set(key, []);
    byStudent.get(key).push(e);
  }
  const flagged = new Map();
  const flag = (id, f) => {
    if (!flagged.has(id)) flagged.set(id, []);
    flagged.get(id).push(f);
  };
  for (const [id, list] of byStudent) {
    const limitHits = list.filter((e) => e.event === "deviceLimit").length;
    if (limitHits) flag(id, { type: "deviceLimit", value: limitHits });
    // distinct IP addresses per (Cairo) day
    const perDay = new Map();
    for (const e of list) {
      if (!e.ip) continue;
      const d = cairoDay(e.createdAt);
      if (!perDay.has(d)) perDay.set(d, new Set());
      perDay.get(d).add(e.ip);
    }
    const [busiestDay, ips] = [...perDay.entries()].sort((a, b) => b[1].size - a[1].size)[0] ?? [null, new Set()];
    if (ips.size >= IPS_PER_DAY) flag(id, { type: "manyIps", value: ips.size, day: busiestDay });
    // two lecture plays from different devices and networks a few minutes apart
    const plays = list.filter((e) => e.event === "play");
    let together = 0;
    for (let k = 1; k < plays.length; k++) {
      const a = plays[k - 1];
      const b = plays[k];
      if (a.ip && b.ip && a.ip !== b.ip && a.deviceId !== b.deviceId && new Date(b.createdAt) - new Date(a.createdAt) <= TWO_PLACES_MINUTES * 60000) together++;
    }
    if (together) flag(id, { type: "twoPlaces", value: together });
  }
  for (const r of resets) if (r.n >= RESETS) flag(String(r._id), { type: "deviceResets", value: r.n });

  const students = await StudentModel.find({ _id: { $in: [...flagged.keys()] } })
    .select("studentname email phone profilePhoto suspended +devices")
    .lean();
  const rows = students.map((s) => {
    const list = byStudent.get(String(s._id)) ?? [];
    return {
      student: { _id: s._id, studentname: s.studentname, email: s.email, phone: s.phone, profilePhoto: s.profilePhoto },
      suspended: s.suspended ?? null,
      devices: (s.devices ?? []).length,
      lastSeen: list.length ? list[list.length - 1].createdAt : null,
      ips: new Set(list.map((e) => e.ip).filter(Boolean)).size,
      flags: flagged.get(String(s._id)),
    };
  });
  rows.sort((a, b) => b.flags.length - a.flags.length || new Date(b.lastSeen ?? 0) - new Date(a.lastSeen ?? 0));
  const suspended = await StudentModel.find({ suspended: { $ne: null } }).select("studentname email phone suspended").lean();
  return json({
    days,
    thresholds: { ipsPerDay: IPS_PER_DAY, deviceResets: RESETS, twoPlacesMinutes: TWO_PLACES_MINUTES, maxDevices: MAX_DEVICES },
    students: rows,
    suspended,
  });
}

/**---------------------------------------------------------------
 * @desc    a student's latest account activity (logins, plays, devices)
 * @route   /api/v1/reports/activity/:id   (id = student)
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function studentActivity({ params }) {
  const student = await StudentModel.findById(params.id).select("studentname suspended +devices").lean();
  if (!student) return json({ message: "student not found" }, 404);
  const events = await ActivityModel.find({ student: student._id })
    .sort({ createdAt: -1 })
    .limit(150)
    .populate("lesson", "title")
    .populate("by", "username")
    .lean();
  return json({ student, events });
}

/* ---------- CSV exports ---------- */

const EXPORTS = ["students", "attendance", "grades", "payments", "receipts", "codes", "atrisk"];
const STATUS_AR = { present: "present", late: "late", absent: "absent", excused: "excused" };

/**---------------------------------------------------------------
 * @desc    download a CSV (?type=students|attendance|grades|payments|
 *          receipts|codes|atrisk, ?term=id)
 * @route   /api/v1/reports/export
 * @method  GET
 * @access  private (only admin)
 ----------------------------------------------------------------*/
export async function exportCsv({ request }) {
  const type = new URL(request.url).searchParams.get("type");
  if (!EXPORTS.includes(type)) return json({ message: "unknown export" }, 400);
  const term = await termOrNull(request);
  const stamp = new Date().toISOString().slice(0, 10);
  const file = (name) => `${name}-${stamp}.csv`;

  if (type === "students") {
    const [students, groups] = await Promise.all([
      StudentModel.find().select("studentname email phone createdAt suspended +walletBalance +devices").sort({ studentname: 1 }).lean(),
      term ? ClassGroupModel.find({ term: term._id }).select("name students").lean() : [],
    ]);
    const classOf = (id) => groups.find((g) => g.students.some((s) => String(s) === String(id)))?.name ?? "";
    return csvResponse(
      file("students"),
      ["Name", "Email", "Phone", "Class", "Wallet (EGP)", "Devices", "Suspended", "Joined"],
      students.map((s) => [s.studentname, s.email, s.phone ?? "", classOf(s._id), s.walletBalance ?? 0, (s.devices ?? []).length, s.suspended ? s.suspended.reason : "", s.createdAt])
    );
  }

  if (type === "attendance") {
    const now = Date.now();
    const sessions = await ClassSessionModel.find({ startsAt: { ...(inTerm(term) ?? {}), $lt: new Date() } })
      .select("title course startsAt durationMinutes records")
      .sort({ startsAt: 1 })
      .populate("course", "title students classGroup")
      .lean();
    const rows = [];
    for (const s of sessions) {
      if (!s.course) continue;
      for (const st of await rosterOf(s.course)) {
        if (!countsFor(s, st._id, now)) continue;
        const record = s.records?.find((r) => String(r.student) === String(st._id));
        rows.push([s.startsAt, s.course.title, s.title ?? "", st.studentname, STATUS_AR[record?.status ?? "absent"]]);
      }
    }
    return csvResponse(file("attendance"), ["Date", "Course", "Session", "Student", "Status"], rows);
  }

  if (type === "grades" || type === "atrisk") {
    if (!term) return json({ message: "no term yet" }, 400);
    if (type === "atrisk") {
      const rows = await atRiskRows(term);
      return csvResponse(
        file("at-risk"),
        ["Student", "Phone", "Class", "Average %", "Attendance %", "Missed homework", "Reasons"],
        rows.map((r) => [
          r.student.studentname,
          r.student.phone ?? "",
          r.className,
          r.average ?? "",
          r.attendance ?? "",
          r.missed,
          r.reasons.map((x) => (x.course ? `${x.type} ${x.course} ${x.value}%` : `${x.type} ${x.value}`)).join("; "),
        ])
      );
    }
    const groups = await ClassGroupModel.find({ term: term._id }).select("students").lean();
    const enrolled = await CourseModel.distinct("students");
    const ids = [...new Set([...groups.flatMap((g) => g.students), ...enrolled].map(String))];
    const students = await StudentModel.find({ _id: { $in: ids } }).select("studentname").sort({ studentname: 1 }).lean();
    const rows = [];
    for (const s of students) {
      const card = await buildReportCard(s._id, term);
      for (const c of card.courses) {
        rows.push([s.studentname, card.group?.name ?? "", c.course.title, c.assignments.percent ?? "", c.quizzes.percent ?? "", c.final ?? "", c.grade ?? "", c.attendance.percent ?? "", c.assignments.missed]);
      }
    }
    return csvResponse(file(`grades-${term.name.replace(/[^\w-]+/g, "_")}`), ["Student", "Class", "Course", "Homework %", "Quizzes %", "Final %", "Grade", "Attendance %", "Missed homework"], rows);
  }

  if (type === "payments") {
    const payments = await PaymentRequestModel.find().sort({ createdAt: -1 }).populate("student", "studentname phone").populate("reviewedBy", "username").lean();
    return csvResponse(
      file("payment-requests"),
      ["Date", "Student", "Phone", "Method", "Sender number", "Amount (EGP)", "Status", "Reason", "Reviewed by", "Reviewed at"],
      payments.map((p) => [p.createdAt, p.student?.studentname ?? "", p.student?.phone ?? "", p.method, p.senderNumber, p.amount, p.status, p.reason ?? "", p.reviewedBy?.username ?? "", p.reviewedAt ?? ""])
    );
  }

  if (type === "receipts") {
    const receipts = await ReceiptModel.find().sort({ createdAt: -1 }).populate("student", "studentname").populate("invoice", "number title").populate("by", "username").lean();
    return csvResponse(
      file("receipts"),
      ["Receipt", "Date", "Student", "Invoice", "For", "Amount (EGP)", "Method", "Reference", "Received by", "Voided"],
      receipts.map((r) => [r.number, r.createdAt, r.student?.studentname ?? "", r.invoice?.number ?? "", r.invoice?.title ?? "", r.amount, r.method, r.reference ?? "", r.by?.username ?? "", r.voided ? "yes" : ""])
    );
  }

  // codes: never the code itself (only its last 4 characters are stored)
  const [codes, batches] = await Promise.all([
    RechargeCodeModel.find().sort({ createdAt: -1 }).populate("usedBy", "studentname").populate("sentTo", "studentname").lean(),
    CodeBatchModel.find().select("name").lean(),
  ]);
  const batchName = new Map(batches.map((b) => [String(b._id), b.name]));
  const now = new Date();
  return csvResponse(
    file("codes"),
    ["Batch", "Code (last 4)", "Value (EGP)", "Status", "Used by", "Used at", "Sent to", "Expires"],
    codes.map((c) => [
      batchName.get(String(c.batch)) ?? "",
      `****-${c.last4}`,
      c.value,
      c.usedBy ? "redeemed" : c.cancelled ? "cancelled" : c.expiresAt && new Date(c.expiresAt) < now ? "expired" : "unused",
      c.usedBy?.studentname ?? "",
      c.usedAt ?? "",
      c.sentTo?.studentname ?? "",
      c.expiresAt ?? "",
    ])
  );
}
