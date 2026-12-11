"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import "./postdetails.css";
import "@/components/courses/courses.css";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import Loader from "@/components/loader/Loader";
import MediaPlayer, { toggleFullscreen } from "@/components/MediaPlayer";
import Watermark from "@/components/Watermark";
import AddComment from "@/components/comments/AddComment";
import CommentList from "@/components/comments/CommentList";
import EditLectureForm from "./EditLectureForm";
import { BuyButton, typeIcon } from "@/views/courses/CoursePage";
import { buyLecture } from "@/redux/apiCalls/walletApicalls";
import { LectureQuizzes } from "@/views/quiz/CourseQuizzes";
import { confirmDelete } from "@/utils/swal";
import { useDates, useT } from "@/i18n";
import { createComment } from "@/redux/apiCalls/commentApicalls";
import {
  addAttachment,
  completeLecture,
  deletePost,
  fetchLessonAnswers,
  fetchLectureViews,
  fetchSinglePost,
  playLecture,
  removeAttachment,
  setExtraViews,
  toggleLikePost,
  updatePostImage,
} from "@/redux/apiCalls/postApicalls";

// "8 / 10", or "waiting for a grade"
export function GradeBadge({ grade, maxScore = 10 }) {
  const t = useT();
  if (!grade) return <span className="course-badge yellow">{t("grades.waiting")}</span>;
  return (
    <span className="course-badge green ltr">
      {grade.score} / {maxScore ?? 10}
    </span>
  );
}

// "view 2 of 3" under the player (students of limited lectures)
function ViewsBadge({ views }) {
  const t = useT();
  if (!views) return null;
  return (
    <p className="views-badge">
      <i className="bi bi-eye"></i>
      {views.allowed
        ? t("protect.viewsOf", { used: views.used, allowed: views.allowed })
        : t("protect.viewsUnlimited", { used: views.used })}
      {" · "}
      {t("protect.viewWindow", { n: views.windowHours })}
    </p>
  );
}

// the PDF with the watermark over it; no "open in a new tab" (that would drop the watermark)
function PdfViewer({ src, title, watermark }) {
  const t = useT();
  const wrap = useRef(null);
  return (
    <div className="media-player">
      <div ref={wrap} className="pdf-wrap" onContextMenu={(e) => e.preventDefault()}>
        <Watermark text={watermark} />
        <iframe src={`${src}#toolbar=0&navpanes=0`} title={title} className="pdf-frame"></iframe>
      </div>
      <div className="media-toolbar">
        <span />
        <button type="button" className="media-fullscreen" onClick={() => toggleFullscreen(wrap.current)}>
          <i className="bi bi-arrows-fullscreen"></i> {t("protect.fullscreen")}
        </button>
      </div>
    </div>
  );
}

// the video / audio / PDF itself, or the "join the course" box when locked
function LectureMedia({ lecture }) {
  const t = useT();
  const dispatch = useDispatch();
  const { student } = useSelector((state) => state.authstudent);
  const playback = useSelector((state) => state.post.playback);
  const play = playback?.postId === lecture._id ? playback : null;

  if (lecture.locked) {
    return (
      <div className="lecture-locked">
        <i className="bi bi-lock-fill"></i>
        <h2>{t("lecture.lockedTitle")}</h2>
        <p>{t("lecture.lockedText")}</p>
        {lecture.blockedBy && (
          <p className="course-note">
            <i className="bi bi-signpost-split"></i>{" "}
            {t({ homework: "progress.needHomework", quiz: "progress.needQuiz" }[lecture.blockedBy.needs] ?? "progress.needComplete", {
              title: lecture.blockedBy.title,
            })}{" "}
            <Link href={`/posts/details/${lecture.blockedBy._id}`}>{t("progress.openIt")}</Link>
          </p>
        )}
        <div className="course-actions" style={{ justifyContent: "center" }}>
          {student && lecture.price > 0 && (
            <BuyButton price={lecture.price} label="buy.lecture" buy={() => dispatch(buyLecture(lecture._id))} />
          )}
          <Link href={`/courses/${lecture.course?._id}`} className="courses-button secondary">
            {t("lecture.goToCourse")}
          </Link>
        </div>
      </div>
    );
  }
  if (!play) return <div className="media-player media-frame" />;
  if (play.error) {
    return (
      <div className="lecture-refused">
        <i className="bi bi-shield-lock"></i>
        <h2>{play.error}</h2>
        {play.views?.allowed > 0 && <p>{t("protect.viewsOf", { used: play.views.used, allowed: play.views.allowed })}</p>}
        <p>{t("protect.askTeacher")}</p>
      </div>
    );
  }
  if (lecture.type === "pdf") {
    return (
      <>
        <PdfViewer src={play.media.url} title={lecture.title} watermark={play.watermark} />
        <ViewsBadge views={play.views} />
      </>
    );
  }
  return (
    <>
      <MediaPlayer
        lessonId={lecture._id}
        src={play.media.url}
        type={lecture.type}
        chapters={lecture.chapters}
        watermark={play.watermark}
        onExpired={() => dispatch(playLecture(lecture._id))}
        onFinished={() => student && !lecture.completed && dispatch(completeLecture(lecture._id, true))}
      />
      <ViewsBadge views={play.views} />
    </>
  );
}

// who opened the lecture and how many times; the teacher can give extra views
function LectureViews({ lecture }) {
  const t = useT();
  const { ago } = useDates();
  const dispatch = useDispatch();
  const data = useSelector((state) => state.post.lectureViews);
  const [extra, setExtra] = useState({});
  const canManage = lecture.access?.canManage;

  useEffect(() => {
    if (canManage) dispatch(fetchLectureViews(lecture._id));
  }, [dispatch, canManage, lecture._id]);

  if (!canManage || !data) return null;
  return (
    <div className="lecture-box">
      <h3>
        <i className="bi bi-eye"></i> {t("protect.viewsTitle", { n: data.views.length })}
        <span className="course-badge">
          {data.maxViews ? t("protect.limitIs", { n: data.maxViews }) : t("protect.noLimit")}
        </span>
      </h3>
      {data.views.length === 0 ? (
        <p>{t("protect.noViews")}</p>
      ) : (
        <table className="views-table">
          <thead>
            <tr>
              <th>{t("col.student")}</th>
              <th>{t("protect.colViews")}</th>
              <th>{t("protect.colLast")}</th>
              {data.maxViews > 0 && <th>{t("protect.colExtra")}</th>}
            </tr>
          </thead>
          <tbody>
            {data.views.map((v) => (
              <tr key={v._id}>
                <td>{v.student?.studentname ?? "-"}</td>
                <td className="ltr">{v.allowed ? `${v.count} / ${v.allowed}` : v.count}</td>
                <td>{v.lastCountedAt ? ago(v.lastCountedAt) : "-"}</td>
                {data.maxViews > 0 && (
                  <td>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={extra[v._id] ?? v.extra}
                      onChange={(e) => setExtra((x) => ({ ...x, [v._id]: e.target.value }))}
                    />{" "}
                    <button
                      className="courses-button secondary"
                      onClick={() => dispatch(setExtraViews(lecture._id, v.student?._id, Number(extra[v._id] ?? v.extra)))}
                    >
                      {t("protect.save")}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// worksheets and other files; the teacher can add and remove them
function Materials({ lecture }) {
  const t = useT();
  const dispatch = useDispatch();
  const canEdit = lecture.access?.canEdit;
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [downloadable, setDownloadable] = useState(true);
  const [saving, setSaving] = useState(false);
  const playback = useSelector((state) => state.post.playback);
  const files = lecture.attachments ?? [];
  // the short-lived link of each file (from playLecture)
  const linkOf = (a) =>
    playback?.postId === lecture._id ? playback.attachments?.find((x) => x._id === a._id)?.url : null;

  if (!files.length && !canEdit) return null;

  const add = async (e) => {
    e.preventDefault();
    if (!file) return toast.warning(t("common.noFile"));
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("downloadable", String(downloadable));
    setSaving(true);
    if (await dispatch(addAttachment(lecture._id, formData))) {
      setTitle("");
      setFile(null);
      e.target.reset();
    }
    setSaving(false);
  };
  const remove = (attachment) =>
    confirmDelete(attachment.title, t("lecture.removeFile")).then((isOk) => {
      if (isOk) dispatch(removeAttachment(lecture._id, attachment._id));
    });

  return (
    <div className="lecture-box">
      <h3>
        <i className="bi bi-paperclip"></i> {t("lecture.materials")}
      </h3>
      <ul className="lecture-files">
        {files.map((a) => (
          <li key={a._id}>
            <i className="bi bi-file-earmark"></i>
            <span className="lecture-file-title">{a.title}</span>
            {a.locked || !linkOf(a) ? (
              <span className="course-badge">
                <i className="bi bi-lock-fill"></i> {t("lecture.lockedFile")}
              </span>
            ) : a.downloadable ? (
              <a href={`${linkOf(a)}?download=1`} className="courses-button secondary">
                <i className="bi bi-download"></i> {t("lecture.download")}
              </a>
            ) : (
              <a href={linkOf(a)} target="_blank" rel="noreferrer" className="courses-button secondary">
                <i className="bi bi-eye"></i> {t("lecture.view")}
              </a>
            )}
            {canEdit && (
              <button className="courses-button danger" onClick={() => remove(a)}>
                <i className="bi bi-trash"></i>
              </button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form onSubmit={add} className="lecture-add-file">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("lecture.fileTitle")} />
          <input type="file" onChange={(e) => setFile(e.target.files[0])} />
          <label className="create-post-check">
            <input type="checkbox" checked={downloadable} onChange={(e) => setDownloadable(e.target.checked)} />{" "}
            {t("lecture.downloadable")}
          </label>
          <button type="submit" className="courses-button" disabled={saving}>
            {t("lecture.addFile")}
          </button>
        </form>
      )}
    </div>
  );
}

// the homework, with "submit your answer" for students and the answers for the teacher
function Homework({ lecture }) {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const { student } = useSelector((state) => state.authstudent);
  const { answers } = useSelector((state) => state.post);
  const canManage = lecture.access?.canManage;
  const assignment = lecture.assignment;

  useEffect(() => {
    if (canManage && assignment?.instructions) dispatch(fetchLessonAnswers(lecture._id));
  }, [dispatch, canManage, assignment?.instructions, lecture._id]);

  if (!assignment?.instructions) return null;
  return (
    <div className="lecture-box lecture-homework">
      <h3>
        <i className="bi bi-journal-check"></i> {t("lecture.homework")}
        {assignment.dueDate && <span className="course-badge yellow">{t("lecture.due", { date: date(assignment.dueDate) })}</span>}
      </h3>
      <p style={{ whiteSpace: "pre-line" }}>{assignment.instructions}</p>
      <p className="course-note">{t("grades.outOf", { n: assignment.maxScore ?? 10 })}</p>
      {student && lecture.myAnswers?.length > 0 && (
        <ul className="lecture-files">
          {lecture.myAnswers.map((a) => (
            <li key={a._id}>
              <i className="bi bi-check2-circle"></i>
              <span className="lecture-file-title">
                {a.title} · <small>{date(a.createdAt)}</small>
              </span>
              <GradeBadge grade={a.grade} maxScore={assignment.maxScore} />
              <Link href={`/posts/student-post-details/${a._id}`} className="courses-button secondary">
                {t("lecture.view")}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {student && !lecture.locked && (
        <Link href={`/create-student-post?lesson=${lecture._id}`} className="courses-button">
          <i className="bi bi-upload"></i> {t("lecture.submitAnswer")}
        </Link>
      )}
      {canManage && (
        <>
          <h4>{t("lecture.answers", { n: answers.length })}</h4>
          {answers.length === 0 ? (
            <p>{t("lecture.noAnswers")}</p>
          ) : (
            <ul className="lecture-files">
              {answers.map((a) => (
                <li key={a._id}>
                  <img src={a.student?.profilePhoto?.url} alt="" className="lecture-answer-photo" />
                  <span className="lecture-file-title">
                    <b>{a.student?.studentname}</b> · {a.title}
                  </span>
                  <small>{date(a.createdAt)}</small>
                  <GradeBadge grade={a.grade} maxScore={assignment.maxScore} />
                  <Link href={`/posts/student-post-details/${a._id}`} className="courses-button secondary">
                    {t("lecture.view")}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default function PostDetails() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const { date } = useDates();
  const { id } = useParams();
  const { post } = useSelector((state) => state.post);
  const { student } = useSelector((state) => state.authstudent);
  const ready = useSelector((state) => state.auth.ready && state.authstudent.ready);

  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState(null);
  const [editing, setEditing] = useState(false);

  // wait for the saved login: the token decides whether the files come back
  useEffect(() => {
    window.scrollTo(0, 0);
    if (ready) dispatch(fetchSinglePost(id));
  }, [dispatch, id, ready]);

  const lecture = post?._id === id ? post : null;
  const locked = lecture ? !!lecture.locked : true;

  // the lecture opened: get its media links (counts the view for students)
  useEffect(() => {
    if (!locked) dispatch(playLecture(id));
  }, [dispatch, id, locked]);

  if (!lecture) return <section className="post-details" />;
  const canEdit = lecture.access?.canEdit;

  const replaceFile = async (e) => {
    e.preventDefault();
    if (!file) return toast.warning(t("common.noFile"));
    const formData = new FormData();
    formData.append("image", file);
    setUploading(true);
    await dispatch(updatePostImage(formData, lecture._id));
    setUploading(false);
    setFile(null);
  };
  const remove = () =>
    confirmDelete(t("details.deleteLesson")).then(async (isOk) => {
      if (!isOk) return;
      const courseId = await dispatch(deletePost(lecture._id));
      if (courseId) router.push(`/courses/${courseId}`);
    });

  return (
    <section className="post-details lecture-page">
      {lecture.course && (
        <Link href={`/courses/${lecture.course._id}`} className="lecture-back">
          <i className="bi bi-arrow-left"></i> {t("lecture.back")}: {lecture.course.title}
        </Link>
      )}
      <h1 className="post-details-title lecture-title">
        <i className={`bi ${typeIcon[lecture.type] ?? typeIcon.video}`}></i> {lecture.title}
        {lecture.isFreePreview && <span className="course-badge green">{t("course.freePreview")}</span>}
      </h1>

      {uploading && <Loader />}
      <LectureMedia lecture={lecture} />
      {student && !lecture.locked && (
        <div className="lecture-complete">
          {lecture.completed ? (
            <>
              <span className="course-badge green">
                <i className="bi bi-check-circle-fill"></i> {t("progress.completed")}
              </span>
              <button className="courses-button secondary" onClick={() => dispatch(completeLecture(lecture._id, false))}>
                {t("progress.undo")}
              </button>
            </>
          ) : (
            <button className="courses-button" onClick={() => dispatch(completeLecture(lecture._id, true))}>
              <i className="bi bi-check2-square"></i> {t("progress.markDone")}
            </button>
          )}
        </div>
      )}

      {canEdit && (
        <div className="lecture-teacher-tools">
          <form onSubmit={replaceFile} className="update-post-image-form">
            <label htmlFor="file" className="update-post-label">
              <i className="bi bi-arrow-repeat"></i> {t("lecture.replaceFile")}
            </label>
            <input onChange={(e) => setFile(e.target.files[0])} style={{ display: "none" }} type="file" id="file" />
            {file && <span className="ltr">{file.name}</span>}
            <button className="post-item-link5" type="submit">
              {t("common.upload")}
            </button>
          </form>
          <div>
            <i onClick={() => setEditing(true)} className="bi bi-pencil-square"></i>
            <i onClick={remove} className="bi bi-trash-fill"></i>
          </div>
        </div>
      )}

      <div className="post-details-user-info">
        <img src={lecture.user?.profilePhoto?.url} alt="" className="post-details-user-image" />
        <div className="post-details-user">
          <strong>
            <Link className="user-name" href={`/profile/${lecture.user?._id}`}>
              {lecture.user?.username}
            </Link>
          </strong>
          <span>{date(lecture.createdAt)}</span>
        </div>
      </div>
      <p className="post-details-description">{lecture.description}</p>

      <Materials lecture={lecture} />
      <Homework lecture={lecture} />
      <LectureQuizzes lecture={lecture} />
      <LectureViews lecture={lecture} />

      <div className="post-details-icon-wrapper">
        <div>
          {student && !lecture.locked && (
            <i
              onClick={() => dispatch(toggleLikePost(lecture._id))}
              className={lecture.likes.includes(student._id) ? "bi bi-hand-thumbs-up-fill" : "bi bi-hand-thumbs-up"}
            ></i>
          )}
          <small className="likes-numbers"> {t("details.likes", { n: lecture.likes.length })}</small>
        </div>
      </div>

      <nav className="lecture-nav">
        {lecture.previous ? (
          <Link href={`/posts/details/${lecture.previous._id}`} className="courses-button secondary">
            <i className="bi bi-arrow-left"></i> {t("lecture.previous")}: {lecture.previous.title}
          </Link>
        ) : (
          <span />
        )}
        {lecture.next && (
          <Link href={`/posts/details/${lecture.next._id}`} className="courses-button">
            {t("lecture.next")}: {lecture.next.title} <i className="bi bi-arrow-right"></i>
          </Link>
        )}
      </nav>

      {/* students who can open the lecture comment on it */}
      {student && !lecture.locked && <AddComment postId={lecture._id} createAction={createComment} />}
      <CommentList comments={lecture.comments} kind="lesson" canStaffReply={!!lecture.access?.canManage} />
      {editing && <EditLectureForm lecture={lecture} close={() => setEditing(false)} />}
    </section>
  );
}
