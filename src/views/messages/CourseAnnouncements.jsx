"use client";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getAnnouncements, removeAnnouncement, saveAnnouncement } from "@/redux/apiCalls/notifyApicalls";
import { confirmDelete } from "@/utils/swal";
import { useDates, useT } from "@/i18n";
import "./messages.css";

function AnnouncementForm({ initial, onSave, onCancel }) {
  const t = useT();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="ann-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await onSave({ title, body, pinned });
        setBusy(false);
        if (ok && !initial) {
          setTitle("");
          setBody("");
          setPinned(false);
        }
      }}
    >
      <input value={title} maxLength={120} placeholder={t("ann.titlePh")} onChange={(e) => setTitle(e.target.value)} required />
      <textarea value={body} maxLength={3000} rows={3} placeholder={t("ann.bodyPh")} onChange={(e) => setBody(e.target.value)} required />
      <label>
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> {t("ann.pin")}
      </label>
      <div className="course-actions">
        <button type="submit" className="msg-btn" disabled={busy}>
          <i className="bi bi-megaphone"></i> {initial ? t("ann.save") : t("ann.post")}
        </button>
        {onCancel && (
          <button type="button" className="msg-btn msg-btn-light" onClick={onCancel}>
            {t("common.cancel")}
          </button>
        )}
      </div>
    </form>
  );
}

// the announcements box on a course page (students of the course and its staff)
export default function CourseAnnouncements({ course }) {
  const t = useT();
  const { date } = useDates();
  const token = useSelector((state) => state.auth.user?.token ?? state.authstudent.student?.token);
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null);
  const [writing, setWriting] = useState(false);
  const allowed = course.access?.canView;

  useEffect(() => {
    if (!allowed || !token) return;
    let live = true;
    getAnnouncements(course._id, token).then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [allowed, token, course._id]);

  if (!allowed || !data) return null;
  const { announcements, canManage } = data;
  if (!canManage && announcements.length === 0) return null;

  const sort = (list) => [...list].sort((a, b) => b.pinned - a.pinned || new Date(b.createdAt) - new Date(a.createdAt));
  const save = async (body, id) => {
    const saved = await saveAnnouncement({ courseId: course._id, id, body, token });
    if (!saved) return false;
    setData((d) => ({ ...d, announcements: sort([saved, ...d.announcements.filter((a) => a._id !== saved._id)]) }));
    setEditing(null);
    setWriting(false);
    return true;
  };

  return (
    <div className="ann-box" id="announcements">
      <div className="msg-page-head">
        <h2>
          <i className="bi bi-megaphone"></i> {t("ann.title")}
        </h2>
        {canManage && !writing && (
          <button type="button" className="msg-btn" onClick={() => setWriting(true)}>
            <i className="bi bi-plus-lg"></i> {t("ann.new")}
          </button>
        )}
      </div>
      {writing && <AnnouncementForm onSave={(body) => save(body)} onCancel={() => setWriting(false)} />}
      {announcements.length === 0 && <p className="msg-empty">{t("ann.none")}</p>}
      {announcements.map((a) =>
        editing === a._id ? (
          <AnnouncementForm key={a._id} initial={a} onSave={(body) => save(body, a._id)} onCancel={() => setEditing(null)} />
        ) : (
          <div key={a._id} className="ann-item">
            <h3>
              {a.pinned && <i className="bi bi-pin-angle-fill ann-pin" title={t("ann.pinned")}></i>} {a.title}
            </h3>
            <p>{a.body}</p>
            <div className="ann-meta">
              <span>
                {a.author?.username} · {date(a.createdAt)}
              </span>
              {canManage && (
                <>
                  <button type="button" className="msg-link" onClick={() => setEditing(a._id)}>
                    {t("common.update")}
                  </button>
                  <button
                    type="button"
                    className="msg-link"
                    onClick={() =>
                      confirmDelete(t("ann.deleteText"), t("common.areYouSure")).then(async (ok) => {
                        if (ok && (await removeAnnouncement(a._id, token))) {
                          setData((d) => ({ ...d, announcements: d.announcements.filter((x) => x._id !== a._id) }));
                        }
                      })
                    }
                  >
                    {t("common.delete")}
                  </button>
                </>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
