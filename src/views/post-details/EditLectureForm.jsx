"use client";
import { useState } from "react";
import "./updatepost.css";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import { formatTime } from "@/components/MediaPlayer";
import { updatePost } from "@/redux/apiCalls/postApicalls";
import { useT } from "@/i18n";

const dayOf = (date) => (date ? new Date(date).toISOString().slice(0, 10) : "");

// title, description, order, free preview, parts and homework of a lecture
export default function EditLectureForm({ lecture, close }) {
  const t = useT();
  const dispatch = useDispatch();
  const [form, setForm] = useState({
    title: lecture.title,
    description: lecture.description,
    order: String(lecture.order ?? 1),
    isFreePreview: !!lecture.isFreePreview,
    maxViews: String(lecture.maxViews ?? 0),
    price: String(lecture.price ?? 0),
    chapters: (lecture.chapters ?? []).map((c) => `${formatTime(c.time)} ${c.title}`).join("\n"),
    assignmentInstructions: lecture.assignment?.instructions ?? "",
    dueDate: dayOf(lecture.assignment?.dueDate),
    maxScore: String(lecture.assignment?.maxScore ?? 10),
  });
  const set = (name) => (e) =>
    setForm((f) => ({ ...f, [name]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (form.title.trim() === "") return toast.error(t("create.titleRequired"));
    if (form.description.trim() === "") return toast.error(t("create.descRequired"));
    dispatch(updatePost({ ...form, order: Number(form.order) || 1, maxViews: Number(form.maxViews) || 0, price: Number(form.price) || 0, maxScore: Number(form.maxScore) || 10, dueDate: form.dueDate || null }, lecture._id));
    close();
  };

  return (
    <div className="update-post">
      <form onSubmit={formSubmitHandler} className="update-post-form">
        <abbr title={t("common.close")}>
          <i onClick={close} className="bi bi-x-circle-fill update-post-form-close"></i>
        </abbr>
        <h1 className="update-post-title">{t("details.updateLesson")}</h1>
        <input value={form.title} onChange={set("title")} className="update-post-input" />
        <textarea value={form.description} onChange={set("description")} className="update-post-textarea" rows="3"></textarea>
        <label className="create-post-label">{t("lecture.order")}</label>
        <input type="number" min="1" value={form.order} onChange={set("order")} className="update-post-input ltr" />
        <label className="create-post-check">
          <input type="checkbox" checked={form.isFreePreview} onChange={set("isFreePreview")} /> {t("lecture.free")}
        </label>
        <label className="create-post-label">{t("buy.lecturePrice")}</label>
        <input type="number" min="0" step="1" value={form.price} onChange={set("price")} className="update-post-input ltr" />
        <label className="create-post-label">{t("protect.maxViews")}</label>
        <input type="number" min="0" max="100" value={form.maxViews} onChange={set("maxViews")} className="update-post-input ltr" />
        <small className="create-post-hint">{t("protect.maxViewsHint")}</small>
        <label className="create-post-label">{t("lecture.chapters")}</label>
        <textarea value={form.chapters} onChange={set("chapters")} className="update-post-textarea ltr" rows="3" placeholder="00:00 ..."></textarea>
        <label className="create-post-label">{t("lecture.assignment")}</label>
        <textarea value={form.assignmentInstructions} onChange={set("assignmentInstructions")} className="update-post-textarea" rows="2"></textarea>
        <label className="create-post-label">{t("lecture.dueDate")}</label>
        <input type="date" value={form.dueDate} onChange={set("dueDate")} className="update-post-input" />
        <label className="create-post-label">{t("grades.fullMark")}</label>
        <input type="number" min="1" max="1000" value={form.maxScore} onChange={set("maxScore")} className="update-post-input ltr" />
        <button type="submit" className="update-post-btn">
          {t("common.update")}
        </button>
      </form>
    </div>
  );
}
