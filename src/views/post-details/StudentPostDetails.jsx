"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import "./postdetails.css";
import "@/components/courses/courses.css";
import "./answer.css";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import Loader from "@/components/loader/Loader";
import AnswerFile from "@/components/posts/AnswerFile";
import AddComment from "@/components/comments/AddComment";
import CommentList from "@/components/comments/CommentList";
import UpdatePostForm from "./UpdatePostForm";
import { confirmDelete } from "@/utils/swal";
import { Fact, Field, PageTop, Panel } from "@/components/ui-page/UiPage";
import { createStudentComment } from "@/redux/apiCalls/studentCommentApicalls";
import {
  deleteStudentPost,
  fetchStudentSinglePost,
  gradeAnswer,
  toggleLikePost,
  updateStudentPost,
  updatestudentPostFile,
} from "@/redux/apiCalls/postStudentApicalls";
import { useDates, useT } from "@/i18n";

// the teacher's mark: a form for the course's teachers, the result for the student
function GradeBox({ answer, canGrade }) {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const [score, setScore] = useState(answer.grade?.score ?? "");
  const [feedback, setFeedback] = useState(answer.grade?.feedback ?? "");
  const grade = answer.grade;
  const max = answer.lesson?.assignment?.maxScore ?? 10;
  const percent = grade ? Math.round((grade.score / max) * 100) : null;
  const tone = percent === null ? "violet" : percent >= 75 ? "green" : percent >= 50 ? "amber" : "red";

  const save = (e) => {
    e.preventDefault();
    if (score === "" || Number(score) < 0) return toast.error(t("grades.scoreRequired"));
    dispatch(gradeAnswer(answer._id, Number(score), feedback));
  };
  return (
    <Panel icon="bi-award" title={t("grades.title")} list={false} className="ad-grade">
      <div className={`ad-score tone-${tone}`}>
        <span className="ui-ring" style={{ "--p": percent ?? 0 }} aria-hidden="true">
          <span className="ltr">{percent === null ? "—" : `${percent}%`}</span>
        </span>
        <span>
          {grade ? (
            <>
              <b className="ltr">
                {grade.score} / {max}
              </b>
              <small>{date(grade.gradedAt)}</small>
            </>
          ) : (
            <>
              <b>{t("teacher.notGraded")}</b>
              <small>{t("grades.waiting")}</small>
            </>
          )}
        </span>
      </div>
      {grade?.feedback && (
        <p className="ui-note ad-feedback">
          <i className="bi bi-chat-quote"></i>
          <span>{grade.feedback}</span>
        </p>
      )}
      {canGrade && (
        <form onSubmit={save} className="ui-form ad-grade-form">
          <Field label={`${t("grades.score")} (${t("teacher.outOf", { n: max })})`}>
            <input type="number" min="0" max={max} step="0.5" value={score} onChange={(e) => setScore(e.target.value)} className="ltr" />
          </Field>
          <Field label={t("grades.feedback")}>
            <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows="3" />
          </Field>
          <div className="ad-grade-actions">
            <button type="submit" className="ui-btn ui-btn-primary">
              <i className="bi bi-check2-circle"></i> {t(grade ? "grades.update" : "grades.save")}
            </button>
            {grade && (
              <button type="button" className="ui-btn ui-btn-ghost" onClick={() => dispatch(gradeAnswer(answer._id, null, ""))}>
                {t("grades.remove")}
              </button>
            )}
          </div>
        </form>
      )}
    </Panel>
  );
}

export default function StudentPostDetails() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const { date } = useDates();
  const { id } = useParams();
  const { studentpost } = useSelector((state) => state.poststudent);
  const { user } = useSelector((state) => state.auth);
  const { student } = useSelector((state) => state.authstudent);

  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState(null);
  const [showUpdate, setShowUpdate] = useState(false);
  const current = studentpost?._id === id ? studentpost : null;
  const isOwner = student && student._id === current?.student?._id;
  // a graded answer is final: its owner can't change it any more
  const canChange = isOwner && !current?.grade;

  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchStudentSinglePost(id));
  }, [dispatch, id]);

  const updateFileSubmitHandler = async (e) => {
    e.preventDefault();
    if (!file) return toast.warning(t("common.noFile"));
    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    await dispatch(updatestudentPostFile(formData, current._id));
    setUploading(false);
    setFile(null);
    dispatch(fetchStudentSinglePost(id));
  };

  const deletePostHandler = () => {
    confirmDelete(t("details.deleteAnswer")).then((isOk) => {
      if (isOk) {
        dispatch(deleteStudentPost(current._id));
        router.push(`/studentprofile/${student._id}`);
      }
    });
  };

  const back = current?.lesson
    ? { href: `/posts/details/${current.lesson._id}`, label: current.lesson.title }
    : current && user
      ? { href: "/teacher-dashboard", label: t("dash.menu") }
      : null;
  const liked = !!user && !!current?.likes.includes(user._id);

  return (
    <section className="ui-page ad">
      <PageTop
        eyebrow={t("teacher.answerEyebrow")}
        icon="bi-journal-check"
        title={current?.title ?? "…"}
        text={current?.lesson ? t("answer.forLecture", { title: current.lesson.title }) : ""}
        back={back}
      >
        {current?.student && (
          <Fact
            href={`/studentprofile/${current.student._id}`}
            icon="bi-person-fill"
            value={current.student.studentname}
            label={date(current.createdAt)}
          />
        )}
        {current && (
          <Fact
            icon="bi-award-fill"
            value={current.grade ? `${current.grade.score} / ${current.lesson?.assignment?.maxScore ?? 10}` : "—"}
            label={current.grade ? t("grades.title") : t("teacher.notGraded")}
          />
        )}
      </PageTop>

      <div className="ui-body">
        {!current ? (
          <Loader label={t("common.loading")} />
        ) : (
          <div className="ui-in ui-split ad-split">
            <div className="ui-form">
              <div className="ui-card ad-answer">
                <div className="ad-file">
                  <AnswerFile url={current.file.url} className="ad-file-preview" />
                </div>
                {canChange && (
                  <form onSubmit={updateFileSubmitHandler} className={`ad-upload ${file ? "on" : ""}`}>
                    <label htmlFor="ad-file" className="ui-btn ui-btn-soft">
                      <i className="bi bi-files"></i> {t("details.selectFile")}
                    </label>
                    <input id="ad-file" type="file" onChange={(e) => setFile(e.target.files[0])} hidden />
                    {file && (
                      <>
                        <span className="ui-muted">
                          <i className="bi bi-paperclip"></i> {file.name}
                        </span>
                        <button className="ui-btn ui-btn-primary" type="submit" disabled={uploading}>
                          <i className="bi bi-upload"></i> {t("common.upload")}
                        </button>
                      </>
                    )}
                  </form>
                )}
                {uploading && <Loader />}

                <div className="ad-author">
                  {current.student?.profilePhoto?.url ? (
                    <img src={current.student.profilePhoto.url} alt="" className="ad-avatar" />
                  ) : (
                    <span className="ad-avatar ad-avatar-empty" aria-hidden="true">
                      <i className="bi bi-person"></i>
                    </span>
                  )}
                  <span className="ui-item-text">
                    <Link href={`/studentprofile/${current.student?._id}`} className="sd-item-link">
                      <b>{current.student?.studentname}</b>
                    </Link>
                    <small>{date(current.createdAt)}</small>
                  </span>
                  <span className="ad-tools">
                    {user ? (
                      <button
                        type="button"
                        className={`ad-like ${liked ? "on" : ""}`}
                        onClick={() => dispatch(toggleLikePost(current._id))}
                        aria-pressed={liked}
                      >
                        <i className={liked ? "bi bi-hand-thumbs-up-fill" : "bi bi-hand-thumbs-up"}></i>
                        {t("details.likes", { n: current.likes.length })}
                      </button>
                    ) : (
                      <span className="ad-like">
                        <i className="bi bi-hand-thumbs-up"></i> {t("details.likes", { n: current.likes.length })}
                      </span>
                    )}
                    {canChange && (
                      <>
                        <button type="button" className="ui-icon-btn" onClick={() => setShowUpdate(true)} aria-label={t("details.updateAnswer")}>
                          <i className="bi bi-pencil"></i>
                        </button>
                        <button type="button" className="ui-icon-btn danger" onClick={deletePostHandler} aria-label={t("common.delete")}>
                          <i className="bi bi-trash3"></i>
                        </button>
                      </>
                    )}
                  </span>
                </div>
                {current.description && <p className="ad-desc">{current.description}</p>}
              </div>

              <Panel icon="bi-chat-left-text" title={t("teacher.comments")} count={current.comments?.length ?? 0} list={false} className="ad-comments">
                {user && <AddComment postId={current._id} createAction={createStudentComment} />}
                <CommentList comments={current.comments} kind="answer" />
              </Panel>
            </div>

            <aside className="ui-split-side">
              <GradeBox key={current.grade?.gradedAt ?? "none"} answer={current} canGrade={!!user} />
              {current.lesson?.assignment?.instructions && (
                <Panel icon="bi-journal-text" title={t("lecture.assignment")} list={false}>
                  <p className="ad-instructions">{current.lesson.assignment.instructions}</p>
                </Panel>
              )}
            </aside>
          </div>
        )}
      </div>

      {showUpdate && (
        <UpdatePostForm post={current} setUpdatePost={setShowUpdate} updateAction={updateStudentPost} heading={t("details.updateAnswer")} />
      )}
    </section>
  );
}
