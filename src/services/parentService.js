import bcrypt from "bcryptjs";
import { json, readJson } from "@/lib/http";
import { clearFailures, ipOf, isBlocked, recordFailure } from "@/lib/rateLimit";
import {
  InvoiceModel,
  ParentModel,
  StudentModel,
  TermModel,
  validateCreateParent,
  validateLoginParent,
  validateUpdateParent,
} from "@/models";
import { currentClassOf } from "./classService";
import { studentOverview } from "./dashboardService";
import { buildReportCard } from "./reportCardService";
import { scheduleOf } from "./invoiceService";

const CHILD_FIELDS = "studentname email phone profilePhoto";

// every id must be a real student
async function checkChildren(ids = []) {
  if (!ids.length) return true;
  return (await StudentModel.countDocuments({ _id: { $in: ids } })) === ids.length;
}

/**---------------------------------------------------------------
 * @desc    parent login
 * @route   /api/v1/parent/login
 * @method  POST
 * @access  public
 ----------------------------------------------------------------*/
export async function loginParent({ request }) {
  const body = await readJson(request);
  const { error } = validateLoginParent(body);
  if (error) return json({ message: error.details[0].message }, 400);
  const email = String(body.email).trim().toLowerCase();
  // same limits as the other logins: 10 wrong passwords per hour per account, 30 per IP
  const limitKeys = [`login:parent:${email}`, `login-ip:${ipOf(request)}`];
  if ((await isBlocked(limitKeys.slice(0, 1), 10)) || (await isBlocked(limitKeys.slice(1), 30))) {
    return json({ message: "too many wrong passwords, try again in an hour or reset your password" }, 429);
  }
  const parent = await ParentModel.findOne({ email }).select("+password");
  const ok = parent ? await bcrypt.compare(body.password, parent.password) : false;
  if (!ok) {
    await recordFailure(limitKeys);
    return json({ message: "invalid email or password" }, 400);
  }
  await clearFailures(limitKeys.slice(0, 1));
  return json({ _id: parent._id, parentname: parent.parentname, token: parent.generateParentToken() });
}

/**---------------------------------------------------------------
 * @desc    every parent account with their children
 * @route   /api/v1/parents
 * @method  GET
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function listParents() {
  const parents = await ParentModel.find().populate("children", CHILD_FIELDS).sort({ parentname: 1 }).lean();
  return json(parents);
}

/**---------------------------------------------------------------
 * @desc    make a parent account { parentname, email, phone, password, children }
 * @route   /api/v1/parents
 * @method  POST
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function createParent({ request }) {
  const { error, value } = validateCreateParent(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  value.email = value.email.toLowerCase();
  if (await ParentModel.exists({ email: value.email })) {
    return json({ message: "this email is already taken" }, 400);
  }
  if (!(await checkChildren(value.children))) return json({ message: "student not found" }, 404);
  const parent = await ParentModel.create({ ...value, password: await bcrypt.hash(value.password, 10) });
  const saved = await ParentModel.findById(parent._id).populate("children", CHILD_FIELDS).lean();
  return json({ message: "parent account created", parent: saved }, 201);
}

/**---------------------------------------------------------------
 * @desc    change a parent's details, password or children
 * @route   /api/v1/parents/:id
 * @method  PUT
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function updateParent({ request, params }) {
  const { error, value } = validateUpdateParent(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const parent = await ParentModel.findById(params.id);
  if (!parent) return json({ message: "parent not found" }, 404);
  if (value.email) {
    value.email = value.email.toLowerCase();
    if (await ParentModel.exists({ email: value.email, _id: { $ne: parent._id } })) {
      return json({ message: "this email is already taken" }, 400);
    }
  }
  if (value.children && !(await checkChildren(value.children))) return json({ message: "student not found" }, 404);
  if (value.password) value.password = await bcrypt.hash(value.password, 10);
  Object.assign(parent, value);
  await parent.save();
  const saved = await ParentModel.findById(parent._id).populate("children", CHILD_FIELDS).lean();
  return json({ message: "parent account updated", parent: saved });
}

/**---------------------------------------------------------------
 * @desc    delete a parent account (the children's accounts stay)
 * @route   /api/v1/parents/:id
 * @method  DELETE
 * @access  private (admin)
 ----------------------------------------------------------------*/
export async function deleteParent({ params }) {
  const parent = await ParentModel.findByIdAndDelete(params.id);
  if (!parent) return json({ message: "parent not found" }, 404);
  return json({ message: "parent account deleted", parentId: parent._id });
}

/**---------------------------------------------------------------
 * @desc    a parent's home: for each child the class, courses + progress,
 *          attendance, homework due, latest grades, quizzes, certificates and
 *          this term's report card summary
 * @route   /api/v1/parent/dashboard
 * @method  GET
 * @access  private (parent)
 ----------------------------------------------------------------*/
export async function parentDashboard({ auth }) {
  const parent = await ParentModel.findById(auth.id).populate("children", "studentname profilePhoto").lean();
  if (!parent) return json({ message: "parent not found" }, 404);
  const term = await TermModel.findOne({ isCurrent: true }).lean();
  const children = [];
  for (const child of parent.children) {
    const [overview, group, card, invoices] = await Promise.all([
      studentOverview(child._id),
      currentClassOf(child._id),
      term ? buildReportCard(child._id, term) : null,
      InvoiceModel.find({ student: child._id, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);
    children.push({
      student: child,
      className: group?.name ?? null,
      ...overview,
      // the class's online meeting link is for the student only
      upcoming: overview.upcoming.map(({ meetingLink: _link, ...session }) => session),
      invoices: invoices.map((inv) => {
        const s = scheduleOf(inv);
        return { _id: inv._id, number: inv.number, title: inv.title, status: inv.status, due: s.due, paid: inv.paid, remaining: s.remaining, overdue: s.overdue, overdueAmount: s.overdueAmount, nextDue: s.nextDue };
      }),
      report: card ? { summary: card.summary, courses: card.courses.map((c) => ({ _id: c.course._id, title: c.course.title, final: c.final, grade: c.grade })) } : null,
    });
  }
  return json({ parentname: parent.parentname, term: term ? { _id: term._id, name: term.name } : null, children });
}
