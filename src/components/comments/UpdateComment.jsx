"use client";
import { useState } from "react";
import "./updatecomment.css";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import { useT } from "@/i18n";

// shared by lesson comments and answer comments; updateAction does the request
export default function UpdateComment({ setUpdateComment, commentForUpdate, updateAction }) {
  const dispatch = useDispatch();
  const t = useT();
  const [text, setText] = useState(commentForUpdate?.text ?? "");

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (text.trim() === "") return toast.error(t("common.writeSomething"));
    dispatch(updateAction(commentForUpdate?._id, { text }));
    setUpdateComment(false);
  };

  return (
    <div className="update-comment">
      <form onSubmit={formSubmitHandler} className="update-comment-form">
        <abbr title={t("common.close")}>
          <i
            onClick={() => setUpdateComment(false)}
            className="bi bi-x-circle-fill update-comment-form-close"
          ></i>
        </abbr>
        <h1 className="update-comment-title">{t("comments.edit")}</h1>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          type="text"
          className="update-comment-input"
        />
        <button type="submit" className="update-comment-btn">
          {t("comments.edit")}
        </button>
      </form>
    </div>
  );
}
