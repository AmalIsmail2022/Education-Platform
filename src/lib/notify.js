import "server-only";
import { after } from "next/server";
import { NotificationModel, ParentModel, StudentModel, UserModel } from "@/models";
import { sendMail } from "@/lib/mailer";
import { formatDate, translate } from "@/i18n/core";

// Notifications for the header bell (phase 12). The text is never stored: the
// browser shows t(`notify.${type}`, data) in the reader's language, and a
// parent gets the `…Child` wording with the child's name in data.child.
// Important ones are also emailed (Arabic + English), after the response is sent.
// A notification must never break the action that caused it: errors are logged.

const MODELS = { user: UserModel, student: StudentModel, parent: ParentModel };

const keyOf = (p) => `${p.kind}:${p.id}`;
export const textKey = (type, data = {}) => `notify.${type}${data.child ? "Child" : ""}`;

function unique(recipients) {
  const seen = new Map();
  for (const r of recipients) if (r?.id) seen.set(keyOf(r), { kind: r.kind, id: String(r.id) });
  return [...seen.values()];
}

const escape = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// runs after the response when called inside a request, right away otherwise (scripts)
function later(task) {
  const run = () => task().catch((err) => console.error("notification email failed:", err.message));
  try {
    after(run);
  } catch {
    return run();
  }
}

// a date in the data is sent as ISO; the email shows it as a date
const readable = (data, lang) => (data.date ? { ...data, date: formatDate(data.date, lang) } : data);

async function emailAll(rows) {
  const byKind = {};
  for (const r of rows) (byKind[r.kind] ??= []).push(r.recipient);
  const emails = {};
  for (const [kind, ids] of Object.entries(byKind)) {
    const people = await MODELS[kind].find({ _id: { $in: ids } }).select("email").lean();
    for (const p of people) emails[`${kind}:${p._id}`] = p.email;
  }
  const base = process.env.APP_URL || "";
  for (const r of rows) {
    const to = emails[`${r.kind}:${r.recipient}`];
    if (!to) continue;
    const key = textKey(r.type, r.data);
    const ar = translate("ar", key, readable(r.data, "ar"));
    const en = translate("en", key, readable(r.data, "en"));
    const link = r.link ? base + r.link : "";
    await sendMail({
      to,
      subject: `${en} - Al-Manhaj`,
      text: `${ar}\n\n${en}${link ? `\n\n${link}` : ""}`,
      html:
        `<div dir="rtl" style="font-family:Tahoma,Arial"><p>${escape(ar)}</p></div><p>${escape(en)}</p>` +
        (link
          ? `<p><a href="${escape(link)}" style="background:#5b4dff;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Al-Manhaj</a></p>`
          : ""),
    });
  }
}

/**
 * notify([{ kind, id }], { type, data, link, key, email })
 *  key   - set it for reminders: a recipient never gets the same key twice
 *  email - also email the people (after the response)
 * returns how many notifications were created
 */
export async function notify(recipients, { type, data = {}, link = "", key, email = false }) {
  try {
    const people = unique(recipients);
    if (!people.length) return 0;
    let rows = people.map((p) => ({ kind: p.kind, recipient: p.id, type, data, link, ...(key ? { key } : {}) }));
    if (key) {
      // upsert on (person, key): only the ones that didn't have it are new
      const result = await NotificationModel.bulkWrite(
        rows.map((row) => ({
          updateOne: {
            filter: { kind: row.kind, recipient: row.recipient, key },
            update: { $setOnInsert: row },
            upsert: true,
          },
        })),
        { ordered: false }
      );
      const fresh = new Set(Object.keys(result.upsertedIds ?? {}).map(Number));
      rows = rows.filter((_, i) => fresh.has(i));
    } else {
      await NotificationModel.insertMany(rows);
    }
    if (email && rows.length) later(() => emailAll(rows));
    return rows.length;
  } catch (err) {
    console.error("notify failed:", err.message);
    return 0;
  }
}

/* ---------- who to tell ---------- */

export const asPeople = (kind, ids) => ids.map((id) => ({ kind, id: String(id._id ?? id) }));

export async function adminsList() {
  return asPeople("user", await UserModel.find({ isAdmin: true }).distinct("_id"));
}

// a course's teacher and the teacher's assistants
export async function staffOf(course) {
  const teacher = course.teacher?._id ?? course.teacher;
  const assistants = await UserModel.find({ role: "assistant", assistantOf: teacher }).distinct("_id");
  return asPeople("user", [teacher, ...assistants]);
}

/**
 * The students themselves, and each one's parents with the child's name added
 * to the data. opts: { type, data, link, parentLink, key, email, parentEmail,
 * parents: false to skip them }
 */
export async function notifyFamilies(studentIds, opts) {
  const ids = [...new Set(studentIds.map((s) => String(s._id ?? s)))];
  if (!ids.length) return 0;
  const { parents = true, parentLink = "/parent", parentEmail = opts.email, ...base } = opts;
  let created = await notify(asPeople("student", ids), base);
  if (!parents) return created;
  try {
    const [students, families] = await Promise.all([
      StudentModel.find({ _id: { $in: ids } }).select("studentname").lean(),
      ParentModel.find({ children: { $in: ids } }).select("children").lean(),
    ]);
    const nameOf = Object.fromEntries(students.map((s) => [String(s._id), s.studentname]));
    for (const id of ids) {
      const parentsOfChild = families.filter((f) => f.children.some((c) => String(c) === id));
      if (!parentsOfChild.length) continue;
      created += await notify(asPeople("parent", parentsOfChild), {
        ...base,
        data: { ...base.data, child: nameOf[id] ?? "" },
        link: parentLink,
        // the parent's reminder is about this child
        key: base.key ? `${base.key}:${id}` : undefined,
        email: parentEmail,
      });
    }
  } catch (err) {
    console.error("notify parents failed:", err.message);
  }
  return created;
}
