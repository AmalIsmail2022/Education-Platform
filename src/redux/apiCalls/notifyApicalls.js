import { notifyActions } from "../slices/notifySlice";
import { postActions } from "../slices/postSlice";
import request from "../../utils/request";
import { activeToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

const auth = (getState) => ({ headers: { Authorization: "Bearer " + activeToken(getState()) } });
const bearer = (token) => ({ headers: { Authorization: "Bearer " + token } });

/* ---------- notifications ---------- */

// the bell's poll; quiet on errors (it runs every minute)
export function fetchUnread() {
  return async (dispatch, getState) => {
    if (!activeToken(getState())) return;
    try {
      const { data } = await request.get("/api/v1/notifications/unread", auth(getState));
      dispatch(notifyActions.setUnread(data));
    } catch {
      /* next poll */
    }
  };
}

export function fetchNotifications(before) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/notifications", { params: before ? { before } : {}, ...auth(getState) });
      dispatch(notifyActions.setList({ ...data, append: !!before }));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// ids = [..] or null for all
export function markNotificationsRead(ids) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put("/api/v1/notifications/read", ids ? { ids } : { all: true }, auth(getState));
      dispatch(notifyActions.markRead({ ids, unread: data.unread }));
    } catch (error) {
      if (!ids) toast.error(errorText(error));
    }
  };
}

export function deleteNotification(id) {
  return async (dispatch, getState) => {
    try {
      await request.delete(`/api/v1/notifications/${id}`, auth(getState));
      dispatch(notifyActions.removeOne(id));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

/* ---------- messages ---------- */

export function fetchConversations() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/conversations", auth(getState));
      dispatch(notifyActions.setConversations(data));
    } catch (error) {
      dispatch(notifyActions.setConversations([]));
      toast.error(errorText(error));
    }
  };
}

export function fetchContacts(q = "") {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/messages/contacts", { params: q ? { q } : {}, ...auth(getState) });
      dispatch(notifyActions.setContacts(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

export function openConversation(id) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/conversations/${id}`, auth(getState));
      dispatch(notifyActions.setThread(data));
      dispatch(fetchUnread());
    } catch (error) {
      dispatch(notifyActions.setThread({ _id: id, notFound: true, messages: [] }));
      toast.error(errorText(error));
    }
  };
}

// new messages since the last one shown (polled while a conversation is open)
export function pollConversation(id, after) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/conversations/${id}`, { params: after ? { after } : {}, ...auth(getState) });
      dispatch(notifyActions.addMessages({ id, messages: data.messages, otherReadAt: data.otherReadAt }));
    } catch {
      /* next poll */
    }
  };
}

export function olderMessages(id, before) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/conversations/${id}`, { params: { before }, ...auth(getState) });
      dispatch(notifyActions.prependMessages({ id, messages: data.messages, more: data.more }));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// returns true when sent
export function sendMessage(id, text) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/conversations/${id}`, { text }, auth(getState));
      dispatch(notifyActions.addMessages({ id, messages: [data.sent] }));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

// a first message to someone; returns the conversation id (or null)
export function startConversation(to, text) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post("/api/v1/conversations", { to, text }, auth(getState));
      return data.conversation;
    } catch (error) {
      toast.error(errorText(error));
      return null;
    }
  };
}

/* ---------- course announcements (no Redux state: one section uses them) ---------- */

export async function getAnnouncements(courseId, token) {
  try {
    const { data } = await request.get(`/api/v1/courses/announcements/${courseId}`, bearer(token));
    return data;
  } catch {
    return null;
  }
}

// returns the saved announcement, or null
export async function saveAnnouncement({ courseId, id, body, token }) {
  try {
    const { data } = id
      ? await request.put(`/api/v1/announcements/${id}`, body, bearer(token))
      : await request.post(`/api/v1/courses/announcements/${courseId}`, body, bearer(token));
    toast.success(serverText(data.message));
    return data.announcement;
  } catch (error) {
    toast.error(errorText(error));
    return null;
  }
}

export async function removeAnnouncement(id, token) {
  try {
    const { data } = await request.delete(`/api/v1/announcements/${id}`, bearer(token));
    toast.success(serverText(data.message));
    return true;
  } catch (error) {
    toast.error(errorText(error));
    return false;
  }
}

/* ---------- lecture Q&A replies ---------- */

// the teacher's login answers as staff, a student's login as the asker
const replyToken = (state) => state.auth.user?.token ?? state.authstudent.student?.token;

export function replyToQuestion(commentId, text) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/comments/replies/${commentId}`, { text }, bearer(replyToken(getState())));
      dispatch(postActions.updateCommentPost(data));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

export function deleteQuestionReply(commentId, replyId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/comments/replies/${commentId}`, {
        params: { reply: replyId },
        ...bearer(replyToken(getState())),
      });
      dispatch(postActions.updateCommentPost(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
