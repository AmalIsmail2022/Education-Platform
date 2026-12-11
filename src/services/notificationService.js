import mongoose from "mongoose";
import { json, readJson } from "@/lib/http";
import { ConversationModel, NotificationModel } from "@/models";

// the bell: everyone sees only their own notifications (kind + id from the token)
const mine = (auth) => ({ kind: auth.kind, recipient: auth.id });

// conversations with a message the person hasn't read yet
export async function unreadConversations(auth) {
  const me = new mongoose.Types.ObjectId(auth.id);
  const conversations = await ConversationModel.find({ participants: { $elemMatch: { kind: auth.kind, id: me } }, "lastMessage.at": { $ne: null } })
    .select("participants lastMessage")
    .lean();
  return conversations.filter((c) => {
    const p = c.participants.find((x) => x.kind === auth.kind && String(x.id) === auth.id);
    const fromOther = !(c.lastMessage.kind === auth.kind && String(c.lastMessage.id) === auth.id);
    return fromOther && (!p.lastReadAt || new Date(p.lastReadAt) < new Date(c.lastMessage.at));
  }).length;
}

/**---------------------------------------------------------------
 * @desc    my notifications, newest first (?before=ISO date for older ones)
 * @route   /api/v1/notifications
 * @method  GET
 * @access  private (anyone logged in)
 ----------------------------------------------------------------*/
export async function listNotifications({ request, auth }) {
  const params = new URL(request.url).searchParams;
  const before = params.get("before");
  const limit = Math.min(Number(params.get("limit")) || 30, 100);
  const filter = { ...mine(auth), ...(before && !isNaN(Date.parse(before)) ? { createdAt: { $lt: new Date(before) } } : {}) };
  const [notifications, unread] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).limit(limit).select("-key -kind -recipient").lean(),
    NotificationModel.countDocuments({ ...mine(auth), readAt: null }),
  ]);
  return json({ notifications, unread, more: notifications.length === limit });
}

/**---------------------------------------------------------------
 * @desc    what the bell polls: unread notifications + unread conversations
 * @route   /api/v1/notifications/unread
 * @method  GET
 * @access  private (anyone logged in)
 ----------------------------------------------------------------*/
export async function unreadCount({ auth }) {
  const [unread, messages, latest] = await Promise.all([
    NotificationModel.countDocuments({ ...mine(auth), readAt: null }),
    unreadConversations(auth),
    NotificationModel.find(mine(auth)).sort({ createdAt: -1 }).limit(8).select("-key -kind -recipient").lean(),
  ]);
  return json({ unread, messages, latest });
}

/**---------------------------------------------------------------
 * @desc    mark read: { ids: [...] } or { all: true }
 * @route   /api/v1/notifications/read
 * @method  PUT
 * @access  private (anyone logged in)
 ----------------------------------------------------------------*/
export async function markRead({ request, auth }) {
  const body = await readJson(request);
  const filter = { ...mine(auth), readAt: null };
  if (!body.all) {
    const ids = Array.isArray(body.ids) ? body.ids.filter((id) => mongoose.Types.ObjectId.isValid(id)).slice(0, 200) : [];
    if (!ids.length) return json({ message: "nothing to mark" }, 400);
    filter._id = { $in: ids };
  }
  const { modifiedCount } = await NotificationModel.updateMany(filter, { readAt: new Date() });
  const unread = await NotificationModel.countDocuments({ ...mine(auth), readAt: null });
  return json({ message: "marked as read", marked: modifiedCount, unread });
}

/**---------------------------------------------------------------
 * @desc    delete one of my notifications
 * @route   /api/v1/notifications/:id
 * @method  DELETE
 * @access  private (its owner)
 ----------------------------------------------------------------*/
export async function deleteNotification({ params, auth }) {
  const { deletedCount } = await NotificationModel.deleteOne({ _id: params.id, ...mine(auth) });
  if (!deletedCount) return json({ message: "notification not found" }, 404);
  return json({ message: "notification deleted" });
}
