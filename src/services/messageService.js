import mongoose from "mongoose";
import { json, readJson } from "@/lib/http";
import { notify } from "@/lib/notify";
import {
  ClassGroupModel,
  ConversationModel,
  CourseModel,
  MessageModel,
  NotificationModel,
  ParentModel,
  StudentModel,
  UserModel,
  validateMessage,
  validateStartConversation,
} from "@/models";
import { rosterOf } from "./scheduleService";

// Private messages between two people (phase 12). Who may start a conversation:
//  admin              - anyone
//  teacher/assistant  - the students of the teacher's courses, their parents,
//                       the teacher's team (teacher + assistants) and the admins
//  student            - the teachers (and assistants) of their courses, their
//                       homeroom teacher and the admins
//  parent             - the same, for each of their children
// Once a conversation exists both sides can always answer in it.

const MAX_PER_HOUR = 120; // messages one person may send per hour
const PAGE = 100;

const keyOf = (p) => `${p.kind}:${String(p.id)}`;
const pairOf = (a, b) => [keyOf(a), keyOf(b)].sort().join("|");
const meOf = (auth) => ({ kind: auth.kind, id: auth.id });
const sameKey = (a, b) => keyOf(a) === keyOf(b);

/* ---------- who is who ---------- */

// names, photos and roles of a list of people: { "kind:id": { … } }
async function describe(people) {
  const ids = { user: [], student: [], parent: [] };
  for (const p of people) ids[p.kind]?.push(p.id);
  const [users, students, parents] = await Promise.all([
    ids.user.length ? UserModel.find({ _id: { $in: ids.user } }).select("username profilePhoto role isAdmin").lean() : [],
    ids.student.length ? StudentModel.find({ _id: { $in: ids.student } }).select("studentname profilePhoto").lean() : [],
    ids.parent.length ? ParentModel.find({ _id: { $in: ids.parent } }).select("parentname children").populate("children", "studentname").lean() : [],
  ]);
  const map = {};
  for (const u of users) {
    map[`user:${u._id}`] = {
      kind: "user",
      id: String(u._id),
      name: u.username,
      photo: u.profilePhoto?.url ?? "",
      role: u.isAdmin ? "admin" : u.role === "assistant" ? "assistant" : "teacher",
    };
  }
  for (const s of students) {
    map[`student:${s._id}`] = { kind: "student", id: String(s._id), name: s.studentname, photo: s.profilePhoto?.url ?? "", role: "student" };
  }
  for (const p of parents) {
    map[`parent:${p._id}`] = {
      kind: "parent",
      id: String(p._id),
      name: p.parentname,
      photo: "",
      role: "parent",
      note: (p.children ?? []).map((c) => c.studentname).join("، "),
    };
  }
  return map;
}

const unknown = (p) => ({ kind: p.kind, id: String(p.id), name: "-", photo: "", role: p.kind === "user" ? "teacher" : p.kind });

// the courses of some students (enrolled or through their classes)
async function coursesOfStudents(studentIds) {
  const classIds = await ClassGroupModel.find({ students: { $in: studentIds } }).distinct("_id");
  const courses = await CourseModel.find({ $or: [{ students: { $in: studentIds } }, { classGroup: { $in: classIds } }] })
    .select("teacher")
    .lean();
  const homeroom = await ClassGroupModel.find({ _id: { $in: classIds }, homeroomTeacher: { $ne: null } }).distinct("homeroomTeacher");
  return { teachers: [...courses.map((c) => c.teacher), ...homeroom] };
}

async function teamOf(teacherIds) {
  const assistants = await UserModel.find({ role: "assistant", assistantOf: { $in: teacherIds } }).distinct("_id");
  return [...teacherIds, ...assistants].map(String);
}

/**
 * Everyone this person may start a conversation with:
 * { all: true } for the admin, otherwise { user: Set, student: Set, parent: Set }
 */
async function reachOf(auth) {
  if (auth.kind === "user" && auth.isAdmin) return { all: true };
  const reach = { user: new Set(), student: new Set(), parent: new Set() };
  const admins = await UserModel.find({ isAdmin: true }).distinct("_id");
  for (const a of admins) reach.user.add(String(a));

  if (auth.kind === "user") {
    const me = await UserModel.findById(auth.id).select("role assistantOf").lean();
    const teacher = me?.role === "assistant" ? me.assistantOf : auth.id;
    if (teacher) for (const id of await teamOf([teacher])) reach.user.add(id);
    const courses = teacher ? await CourseModel.find({ teacher }).select("students classGroup").lean() : [];
    for (const c of courses) for (const s of await rosterOf(c)) reach.student.add(String(s._id));
    const parents = await ParentModel.find({ children: { $in: [...reach.student] } }).distinct("_id");
    for (const p of parents) reach.parent.add(String(p));
  } else {
    let children = [auth.id];
    if (auth.kind === "parent") {
      const parent = await ParentModel.findById(auth.id).select("children").lean();
      children = (parent?.children ?? []).map(String);
    }
    if (children.length) {
      const { teachers } = await coursesOfStudents(children);
      for (const id of await teamOf([...new Set(teachers.map(String))])) reach.user.add(id);
    }
  }
  reach.user.delete(auth.kind === "user" ? auth.id : "");
  return reach;
}

const canReach = (reach, p) => reach.all || reach[p.kind]?.has(String(p.id));

async function exists(p) {
  const model = { user: UserModel, student: StudentModel, parent: ParentModel }[p.kind];
  return !!(await model.exists({ _id: p.id }));
}

function otherOf(conversation, auth) {
  return conversation.participants.find((p) => !(p.kind === auth.kind && String(p.id) === auth.id));
}

function myPart(conversation, auth) {
  return conversation.participants.find((p) => p.kind === auth.kind && String(p.id) === auth.id);
}

async function tooMany(auth) {
  const since = new Date(Date.now() - 3600e3);
  return (await MessageModel.countDocuments({ "sender.kind": auth.kind, "sender.id": auth.id, createdAt: { $gt: since } })) >= MAX_PER_HOUR;
}

// adds the message, moves the conversation up and tells the other person
async function addMessage(conversation, auth, text) {
  const now = new Date();
  const message = await MessageModel.create({ conversation: conversation._id, sender: meOf(auth), text });
  await ConversationModel.updateOne(
    { _id: conversation._id, participants: { $elemMatch: { kind: auth.kind, id: auth.id } } },
    {
      $set: {
        lastMessage: { text: text.slice(0, 140), kind: auth.kind, id: auth.id, at: now },
        "participants.$.lastReadAt": now,
      },
    }
  );
  const other = otherOf(conversation, auth);
  const me = (await describe([meOf(auth)]))[keyOf(meOf(auth))];
  const link = `/messages?c=${conversation._id}`;
  // one "new message" notification per conversation while it is unread
  await NotificationModel.deleteMany({ kind: other.kind, recipient: other.id, type: "message", link, readAt: null });
  await notify([{ kind: other.kind, id: other.id }], {
    type: "message",
    data: { name: me?.name ?? "" },
    link,
    // parents seldom open the site: they also get it by email
    email: other.kind === "parent",
  });
  return message;
}

/**---------------------------------------------------------------
 * @desc    the people I may write to (?q= filters by name)
 * @route   /api/v1/messages/contacts
 * @method  GET
 * @access  private (anyone logged in)
 ----------------------------------------------------------------*/
export async function listContacts({ request, auth }) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  const nameMatch = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
  const reach = await reachOf(auth);
  const pick = (set) => (reach.all ? {} : { _id: { $in: [...set] } });
  const LIMIT = 100;
  const [users, students, parents] = await Promise.all([
    UserModel.find({ ...pick(reach.user ?? []), ...(reach.all ? { _id: { $ne: auth.id } } : {}), ...(nameMatch ? { username: nameMatch } : {}) })
      .select("_id")
      .limit(LIMIT)
      .lean(),
    StudentModel.find({ ...pick(reach.student ?? []), ...(nameMatch ? { studentname: nameMatch } : {}) }).select("_id").limit(LIMIT).lean(),
    ParentModel.find({ ...pick(reach.parent ?? []), ...(nameMatch ? { parentname: nameMatch } : {}) }).select("_id").limit(LIMIT).lean(),
  ]);
  const people = [
    ...users.map((u) => ({ kind: "user", id: String(u._id) })),
    ...students.map((s) => ({ kind: "student", id: String(s._id) })),
    ...parents.map((p) => ({ kind: "parent", id: String(p._id) })),
  ];
  const info = await describe(people);
  const order = { admin: 0, teacher: 1, assistant: 2, student: 3, parent: 4 };
  const contacts = people
    .map((p) => info[keyOf(p)])
    .filter(Boolean)
    .sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));
  return json(contacts);
}

/**---------------------------------------------------------------
 * @desc    my conversations, latest first
 * @route   /api/v1/conversations
 * @method  GET
 * @access  private (anyone logged in)
 ----------------------------------------------------------------*/
export async function listConversations({ auth }) {
  const me = new mongoose.Types.ObjectId(auth.id);
  const conversations = await ConversationModel.find({ participants: { $elemMatch: { kind: auth.kind, id: me } } })
    .sort({ "lastMessage.at": -1, updatedAt: -1 })
    .limit(200)
    .lean();
  const info = await describe(conversations.map((c) => otherOf(c, auth)));
  return json(
    conversations.map((c) => {
      const other = otherOf(c, auth);
      const mineLast = c.lastMessage?.kind === auth.kind && String(c.lastMessage?.id) === auth.id;
      const readAt = myPart(c, auth)?.lastReadAt;
      return {
        _id: c._id,
        other: info[keyOf(other)] ?? unknown(other),
        lastMessage: c.lastMessage?.at ? { text: c.lastMessage.text, at: c.lastMessage.at, mine: mineLast } : null,
        unread: !!c.lastMessage?.at && !mineLast && (!readAt || new Date(readAt) < new Date(c.lastMessage.at)),
      };
    })
  );
}

/**---------------------------------------------------------------
 * @desc    start a conversation (or continue the one with that person)
 *          { to: { kind, id }, text }
 * @route   /api/v1/conversations
 * @method  POST
 * @access  private (anyone logged in, see reachOf)
 ----------------------------------------------------------------*/
export async function startConversation({ request, auth }) {
  const { error, value } = validateStartConversation(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const me = meOf(auth);
  const to = { kind: value.to.kind, id: value.to.id };
  if (sameKey(me, to)) return json({ message: "you can't message yourself" }, 400);
  if (!(await exists(to))) return json({ message: "person not found" }, 404);
  const pair = pairOf(me, to);
  let conversation = await ConversationModel.findOne({ pair });
  if (!conversation && !canReach(await reachOf(auth), to)) {
    return json({ message: "you can't message this person" }, 403);
  }
  if (await tooMany(auth)) return json({ message: "too many messages, try again later" }, 429);
  if (!conversation) {
    try {
      conversation = await ConversationModel.create({ pair, participants: [me, to] });
    } catch (err) {
      if (err.code !== 11000) throw err;
      conversation = await ConversationModel.findOne({ pair });
    }
  }
  const message = await addMessage(conversation, auth, value.text);
  return json({ message: "message sent", conversation: conversation._id, sent: message }, 201);
}

async function myConversation(id, auth) {
  const conversation = await ConversationModel.findById(id).lean();
  if (!conversation || !myPart(conversation, auth)) return null;
  return conversation;
}

/**---------------------------------------------------------------
 * @desc    a conversation's messages (oldest first; ?after=ISO for new ones,
 *          ?before=ISO for older ones); marks it read
 * @route   /api/v1/conversations/:id
 * @method  GET
 * @access  private (its two people)
 ----------------------------------------------------------------*/
export async function getConversation({ request, params, auth }) {
  const conversation = await myConversation(params.id, auth);
  if (!conversation) return json({ message: "conversation not found" }, 404);
  const search = new URL(request.url).searchParams;
  const after = search.get("after");
  const before = search.get("before");
  const filter = { conversation: conversation._id };
  if (after && !isNaN(Date.parse(after))) filter.createdAt = { $gt: new Date(after) };
  else if (before && !isNaN(Date.parse(before))) filter.createdAt = { $lt: new Date(before) };
  const newest = await MessageModel.find(filter).sort({ createdAt: -1 }).limit(PAGE).lean();
  const now = new Date();
  await Promise.all([
    ConversationModel.updateOne(
      { _id: conversation._id, participants: { $elemMatch: { kind: auth.kind, id: auth.id } } },
      { $set: { "participants.$.lastReadAt": now } }
    ),
    NotificationModel.updateMany(
      { kind: auth.kind, recipient: auth.id, type: "message", link: `/messages?c=${conversation._id}`, readAt: null },
      { readAt: now }
    ),
  ]);
  const other = otherOf(conversation, auth);
  const info = await describe([other]);
  const otherRead = other.lastReadAt;
  return json({
    _id: conversation._id,
    other: info[keyOf(other)] ?? unknown(other),
    // when the other person last opened it ("seen")
    otherReadAt: otherRead ?? null,
    more: !after && newest.length === PAGE,
    messages: newest.reverse().map((m) => ({
      _id: m._id,
      text: m.text,
      createdAt: m.createdAt,
      mine: m.sender.kind === auth.kind && String(m.sender.id) === auth.id,
    })),
  });
}

/**---------------------------------------------------------------
 * @desc    answer in a conversation { text }
 * @route   /api/v1/conversations/:id
 * @method  POST
 * @access  private (its two people)
 ----------------------------------------------------------------*/
export async function sendMessage({ request, params, auth }) {
  const { error, value } = validateMessage(await readJson(request));
  if (error) return json({ message: error.details[0].message }, 400);
  const conversation = await myConversation(params.id, auth);
  if (!conversation) return json({ message: "conversation not found" }, 404);
  if (await tooMany(auth)) return json({ message: "too many messages, try again later" }, 429);
  const message = await addMessage(conversation, auth, value.text);
  return json({ message: "message sent", sent: { _id: message._id, text: message.text, createdAt: message.createdAt, mine: true } }, 201);
}
