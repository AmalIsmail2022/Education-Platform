"use client";
import { useState } from "react";
import "./addcomment.css";
import { toast } from "react-toastify";
import { useDispatch } from "react-redux";
import { useT } from "@/i18n";

// shared by lessons (students comment) and answers (teachers comment)
export default function AddComment({ postId, createAction }) {
  const dispatch = useDispatch();
  const t = useT();
  const [text, setText] = useState("");

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (text.trim() === "") return toast.error(t("common.writeSomething"));
    dispatch(createAction({ text, postId }));
    setText("");
  };

  return (
    <form onSubmit={formSubmitHandler} className="add-comment">
      <input
        type="text"
        placeholder={t("comments.add")}
        className="add-comment-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="add-comment-btn">
        {t("comments.send")}
      </button>
    </form>
  );
}
