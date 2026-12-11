import { createSlice } from "@reduxjs/toolkit";

// phase 12: the header bell (unread counts + latest), the notifications page,
// and private messages (conversation list, the open conversation, contacts)
const notifySlice = createSlice({
  name: "notify",
  initialState: {
    unread: 0,
    messages: 0,
    latest: [],
    list: [],
    more: false,
    conversations: null,
    thread: null,
    contacts: [],
  },
  reducers: {
    setUnread(state, action) {
      state.unread = action.payload.unread;
      state.messages = action.payload.messages;
      state.latest = action.payload.latest;
    },
    setList(state, action) {
      const { notifications, more, unread, append } = action.payload;
      state.list = append ? [...state.list, ...notifications] : notifications;
      state.more = more;
      state.unread = unread;
    },
    markRead(state, action) {
      const { ids, unread } = action.payload;
      const now = new Date().toISOString();
      const hit = (n) => !n.readAt && (!ids || ids.includes(n._id));
      for (const n of state.list) if (hit(n)) n.readAt = now;
      for (const n of state.latest) if (hit(n)) n.readAt = now;
      state.unread = unread;
    },
    removeOne(state, action) {
      state.list = state.list.filter((n) => n._id !== action.payload);
      state.latest = state.latest.filter((n) => n._id !== action.payload);
    },
    setConversations(state, action) {
      state.conversations = action.payload;
    },
    setThread(state, action) {
      state.thread = action.payload;
    },
    // new messages from polling or from sending
    addMessages(state, action) {
      const { id, messages, otherReadAt } = action.payload;
      if (!state.thread || state.thread._id !== id) return;
      const known = new Set(state.thread.messages.map((m) => m._id));
      state.thread.messages.push(...messages.filter((m) => !known.has(m._id)));
      if (otherReadAt !== undefined) state.thread.otherReadAt = otherReadAt;
    },
    prependMessages(state, action) {
      const { id, messages, more } = action.payload;
      if (!state.thread || state.thread._id !== id) return;
      state.thread.messages = [...messages, ...state.thread.messages];
      state.thread.more = more;
    },
    setContacts(state, action) {
      state.contacts = action.payload;
    },
  },
});

export const notifyReducer = notifySlice.reducer;
export const notifyActions = notifySlice.actions;
