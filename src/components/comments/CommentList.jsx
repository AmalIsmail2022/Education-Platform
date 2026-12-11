"use client";
import { useState } from "react";
import Link from "next/link";
import "./commentlist.css";
import { useDispatch, useSelector } from "react-redux";
import UpdateComment from "./UpdateComment";
import { useDates, useT } from "@/i18n";
import { confirmDelete } from "@/utils/swal";
import { deleteComment, updateComment } from "@/redux/apiCalls/commentApicalls";
import { deleteQuestionReply, replyToQuestion } from "@/redux/apiCalls/notifyApicalls";
import "@/views/messages/messages.css";
import {
  deleteStudentComment,
  updateStudentComment,
} from "@/redux/apiCalls/studentCommentApicalls";

// Lesson comments are written by students, answer comments by teachers;
// each kind has its own author field, profile page and API calls.
const kinds = {
  lesson: {
    author: (c) => c.student,
    name: (c) => c.studentname,
    profile: (c) => `/studentprofile/${c.student}`,
    isMine: (c, { student }) => student?._id === c.student,
    remove: deleteComment,
    update: updateComment,
  },
  answer: {
    author: (c) => c.user,
    name: (c) => c.username,
    profile: (c) => `/profile/${c.user}`,
    isMine: (c, { user }) => user?._id === c.user,
    remove: deleteStudentComment,
    update: updateStudentComment,
  },
};

// answers under a lecture question (phase 12): the course's staff and the asker write them
function Replies({ comment, canStaffReply }) {
  const dispatch = useDispatch();
  const t = useT();
  const { ago } = useDates();
  const { user } = useSelector((state) => state.auth);
  const { student } = useSelector((state) => state.authstudent);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const asker = student?._id === comment.student;
  const canReply = (!!user && canStaffReply) || asker;
  const replies = comment.replies ?? [];
  const mine = (r) => (r.author.kind === "user" ? user?._id : student?._id) === r.author.id;

  if (!replies.length && !canReply) return null;
  return (
    <div className="qa-replies">
      {replies.map((r) => (
        <div key={r._id} className="qa-reply">
          {r.staff && <span className="qa-staff">{t("qa.teacher")}</span>}
          <b>{r.author.name}</b>
          <span className="qa-reply-text">{r.text}</span> <span className="comment-item-time">{ago(r.createdAt)}</span>
          {(mine(r) || (!!user && canStaffReply)) && (
            <i
              className="bi bi-trash"
              style={{ cursor: "pointer", marginInlineStart: 8 }}
              onClick={() => dispatch(deleteQuestionReply(comment._id, r._id))}
            ></i>
          )}
        </div>
      ))}
      {canReply &&
        (open ? (
          <form
            className="qa-reply-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!text.trim()) return;
              if (await dispatch(replyToQuestion(comment._id, text.trim()))) {
                setText("");
                setOpen(false);
              }
            }}
          >
            <input autoFocus value={text} maxLength={2000} placeholder={t("qa.replyPh")} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="msg-btn">
              {t("comments.send")}
            </button>
          </form>
        ) : (
          <button type="button" className="msg-link" onClick={() => setOpen(true)}>
            <i className="bi bi-reply"></i> {asker ? t("qa.addMore") : t("qa.reply")}
          </button>
        ))}
    </div>
  );
}

export default function CommentList({ comments, kind = "lesson", canStaffReply = false }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { student } = useSelector((state) => state.authstudent);
  const k = kinds[kind];
  const t = useT();
  const { ago } = useDates();

  const [commentForUpdate, setCommentForUpdate] = useState(null);

  const deleteCommentHandler = (commentId) => {
    confirmDelete(t("comments.deleteText"), t("comments.deleteTitle")).then((isOk) => {
      if (isOk) dispatch(k.remove(commentId));
    });
  };

  return (
    <div className="comment-list" id={kind === "lesson" ? "comments" : undefined}>
      <h4 className="comment-list-count">{t("comments.count", { n: comments?.length ?? 0 })}</h4>

      {comments?.map((comment) => (
        <div key={comment._id} className="comment-item">
          <div className="comment-item-info">
            <Link href={k.profile(comment)} className="comment-item-username">
              {k.name(comment)}
            </Link>
            <div className="comment-item-time">
              {ago(comment.createdAt)}
            </div>
          </div>
          <p className="comment-item-text">{comment.text}</p>
          {kind === "lesson" && <Replies comment={comment} canStaffReply={canStaffReply} />}
          {k.isMine(comment, { user, student }) && (
            <div className="comment-item-icon-wrapper">
              <i
                onClick={() => setCommentForUpdate(comment)}
                className="bi bi-pencil-square"
              ></i>
              <i
                onClick={() => deleteCommentHandler(comment._id)}
                className="bi bi-trash-fill"
              ></i>
            </div>
          )}
        </div>
      ))}
      {commentForUpdate && (
        <UpdateComment
          commentForUpdate={commentForUpdate}
          setUpdateComment={() => setCommentForUpdate(null)}
          updateAction={k.update}
        />
      )}
    </div>
  );
}
