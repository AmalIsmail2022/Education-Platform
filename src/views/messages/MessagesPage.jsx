"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Loader from "@/components/loader/Loader";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchContacts,
  fetchConversations,
  olderMessages,
  openConversation,
  pollConversation,
  sendMessage,
  startConversation,
} from "@/redux/apiCalls/notifyApicalls";
import { notifyActions } from "@/redux/slices/notifySlice";
import { useDates, useT } from "@/i18n";
import { PageTop } from "@/components/ui-page/UiPage";
import "./messages.css";

const POLL_MS = 10 * 1000;
const BLANK = "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png";

function Avatar({ person }) {
  return <img className="msg-avatar" src={person?.photo || BLANK} alt="" />;
}

function RoleTag({ person }) {
  const t = useT();
  if (!person) return null;
  return <span className={`msg-role msg-role-${person.role}`}>{t(`messages.role.${person.role}`)}</span>;
}

// the box at the bottom of a conversation (Enter sends, Shift+Enter = new line)
function Composer({ onSend, autoFocus }) {
  const t = useT();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    const ok = await onSend(value);
    setBusy(false);
    if (ok) setText("");
  };
  return (
    <form className="msg-composer" onSubmit={submit}>
      <textarea
        value={text}
        maxLength={2000}
        rows={2}
        autoFocus={autoFocus}
        placeholder={t("messages.placeholder")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) submit(e);
        }}
      />
      <button type="submit" className="msg-btn" disabled={busy || !text.trim()}>
        <i className="bi bi-send"></i> {t("messages.send")}
      </button>
    </form>
  );
}

function Thread({ id }) {
  const dispatch = useDispatch();
  const t = useT();
  const { ago, date } = useDates();
  const thread = useSelector((state) => state.notify.thread);
  const end = useRef(null);
  const ready = thread?._id === id && !thread.notFound;
  const last = ready ? thread.messages[thread.messages.length - 1] : null;
  const lastAt = last?.createdAt;

  useEffect(() => {
    dispatch(notifyActions.setThread(null));
    dispatch(openConversation(id));
  }, [dispatch, id]);

  // new messages every 10 seconds while the tab is visible
  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") dispatch(pollConversation(id, lastAt));
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [dispatch, id, ready, lastAt]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [last?._id]);

  if (!thread || thread._id !== id) return <Loader label={t("common.loading")} />;
  if (thread.notFound) return <p className="msg-empty">{t("messages.notFound")}</p>;

  const seen = last?.mine && thread.otherReadAt && new Date(thread.otherReadAt) >= new Date(last.createdAt);
  return (
    <div className="msg-thread">
      <div className="msg-thread-head">
        <Avatar person={thread.other} />
        <div>
          <b>{thread.other.name}</b> <RoleTag person={thread.other} />
          {thread.other.note && <div className="msg-note">{t("messages.parentOf", { names: thread.other.note })}</div>}
        </div>
      </div>
      <div className="msg-bubbles">
        {thread.more && (
          <button type="button" className="msg-link" onClick={() => dispatch(olderMessages(id, thread.messages[0].createdAt))}>
            {t("messages.older")}
          </button>
        )}
        {thread.messages.length === 0 && <p className="msg-empty">{t("messages.noMessages")}</p>}
        {thread.messages.map((m, i) => {
          const day = date(m.createdAt);
          const showDay = i === 0 || day !== date(thread.messages[i - 1].createdAt);
          return (
            <div key={m._id}>
              {showDay && <div className="msg-day">{day}</div>}
              <div className={`msg-bubble ${m.mine ? "msg-mine" : "msg-theirs"}`}>
                <p>{m.text}</p>
                <span className="msg-time">{ago(m.createdAt)}</span>
              </div>
            </div>
          );
        })}
        {seen && <div className="msg-seen">{t("messages.seen")}</div>}
        <div ref={end}></div>
      </div>
      <Composer onSend={(text) => dispatch(sendMessage(id, text))} autoFocus />
    </div>
  );
}

// pick someone, write the first message
function NewConversation({ preset, onStarted, onCancel }) {
  const dispatch = useDispatch();
  const t = useT();
  const contacts = useSelector((state) => state.notify.contacts);
  const [q, setQ] = useState("");
  const [chosenKey, setChosenKey] = useState(preset ?? null);

  useEffect(() => {
    const timer = setTimeout(() => dispatch(fetchContacts(q)), q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [dispatch, q]);

  const chosen = contacts.find((c) => `${c.kind}:${c.id}` === chosenKey);

  if (chosen) {
    return (
      <div className="msg-thread">
        <div className="msg-thread-head">
          <Avatar person={chosen} />
          <div>
            <b>{chosen.name}</b> <RoleTag person={chosen} />
            {chosen.note && <div className="msg-note">{t("messages.parentOf", { names: chosen.note })}</div>}
          </div>
          <button type="button" className="msg-link msg-push" onClick={() => setChosenKey(null)}>
            {t("messages.change")}
          </button>
        </div>
        <div className="msg-bubbles">
          <p className="msg-empty">{t("messages.firstMessage")}</p>
        </div>
        <Composer
          autoFocus
          onSend={async (text) => {
            const id = await dispatch(startConversation({ kind: chosen.kind, id: chosen.id }, text));
            if (id) onStarted(id);
            return !!id;
          }}
        />
      </div>
    );
  }

  return (
    <div className="msg-thread">
      <div className="msg-thread-head">
        <b>{t("messages.newTitle")}</b>
        <button type="button" className="msg-link msg-push" onClick={onCancel}>
          {t("common.cancel")}
        </button>
      </div>
      <input className="msg-search" value={q} placeholder={t("messages.search")} onChange={(e) => setQ(e.target.value)} />
      <ul className="msg-contacts">
        {contacts.length === 0 && <li className="msg-empty">{t("messages.noContacts")}</li>}
        {contacts.map((c) => (
          <li key={`${c.kind}:${c.id}`}>
            <button type="button" className="msg-contact" onClick={() => setChosenKey(`${c.kind}:${c.id}`)}>
              <Avatar person={c} />
              <span>
                <b>{c.name}</b> <RoleTag person={c} />
                {c.note && <span className="msg-note">{t("messages.parentOf", { names: c.note })}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MessagesPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();
  const { ago } = useDates();
  const conversations = useSelector((state) => state.notify.conversations);
  const thread = useSelector((state) => state.notify.thread);
  const current = params.get("c");
  const to = params.get("to"); // "user:<id>" from a "send a message" button
  const [composing, setComposing] = useState(!!to);
  const messagesInThread = thread?.messages?.length ?? 0;

  // the list refreshes when a conversation is opened or gets a message
  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch, current, messagesInThread]);

  // an open "to=" link for someone we already talk to goes to that conversation
  const existing = useMemo(
    () => (to && conversations ? conversations.find((c) => `${c.other.kind}:${c.other.id}` === to) : null),
    [to, conversations]
  );
  useEffect(() => {
    if (existing) router.replace(`/messages?c=${existing._id}`);
  }, [existing, router]);

  // parents get a way back to their dashboard (the page is shared with teachers and students)
  const parentOnly = useSelector((state) => !state.auth.user && !state.authstudent.student && !!state.authparent.parent);
  const teacherOnly = useSelector((state) => !!state.auth.user && !state.authstudent.student && !state.authparent.parent);
  const showThread = composing || !!current;
  const startNew = () => {
    setComposing(true);
    router.replace("/messages");
  };
  return (
    <section className="ui-page msg-page">
      <PageTop
        eyebrow={t("messages.title")}
        icon="bi-chat-dots"
        title={t("messages.heroTitle")}
        text={t("messages.heroText")}
        back={parentOnly ? { href: "/parent", label: t("parent.menu") } : teacherOnly ? { href: "/teacher-dashboard", label: t("dash.menu") } : null}
      >
        <button type="button" className="ui-btn ui-btn-primary" onClick={startNew}>
          <i className="bi bi-pencil-square"></i> {t("messages.new")}
        </button>
      </PageTop>
      <div className="ui-body">
        <div className={`msg-layout ${showThread ? "msg-has-thread" : ""}`}>
          <aside className="msg-list">
            {conversations === null && <Loader label={t("common.loading")} />}
            {conversations?.length === 0 && <p className="msg-empty">{t("messages.none")}</p>}
            {conversations?.map((c) => (
              <button
                key={c._id}
                type="button"
                className={`msg-conv ${c._id === current ? "msg-conv-active" : ""} ${c.unread ? "msg-conv-unread" : ""}`}
                onClick={() => {
                  setComposing(false);
                  router.replace(`/messages?c=${c._id}`);
                }}
              >
                <Avatar person={c.other} />
                <span className="msg-conv-body">
                  <span className="msg-conv-top">
                    <b>{c.other.name}</b>
                    {c.lastMessage && <span className="msg-time">{ago(c.lastMessage.at)}</span>}
                  </span>
                  <span className="msg-conv-last">
                    {c.lastMessage?.mine && `${t("messages.you")}: `}
                    {c.lastMessage?.text}
                  </span>
                </span>
                {c.unread && <span className="msg-dot"></span>}
              </button>
            ))}
          </aside>
          <div className="msg-main">
            {showThread && (
              <button
                type="button"
                className="msg-link msg-back"
                onClick={() => {
                  setComposing(false);
                  router.replace("/messages");
                }}
              >
                <i className="bi bi-arrow-left-short msg-back-icon"></i> {t("messages.back")}
              </button>
            )}
            {composing && !current && !existing ? (
              <NewConversation
                preset={to}
                onCancel={() => setComposing(false)}
                onStarted={(id) => {
                  setComposing(false);
                  router.replace(`/messages?c=${id}`);
                }}
              />
            ) : current ? (
              <Thread id={current} />
            ) : (
              <div className="msg-pick">
                <span className="msg-pick-icon">
                  <i className="bi bi-chat-heart"></i>
                </span>
                <p>{t("messages.pick")}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
