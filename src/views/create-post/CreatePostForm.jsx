"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import "./createpost.css";
import "@/components/courses/courses.css";
import { toast } from "react-toastify";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import Loader from "@/components/loader/Loader";
import { Check, Fact, Field, FileDrop, FormGroup, PageTop } from "@/components/ui-page/UiPage";
import { createPost, fetchSinglePost } from "@/redux/apiCalls/postApicalls";
import { createStudentPost } from "@/redux/apiCalls/postStudentApicalls";
import { fetchCourses } from "@/redux/apiCalls/courseApicalls";
import { useT } from "@/i18n";

const accepts = { video: "video/*", audio: "audio/*", pdf: "application/pdf" };
const typeIcons = { video: "bi-camera-video", audio: "bi-mic", pdf: "bi-file-earmark-pdf" };

// the gradient button with a spinner while the upload runs
function SubmitBar({ busy, label, hint }) {
  return (
    <div className="ui-form-foot">
      <small className="ui-hint">{hint}</small>
      <button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>
        {busy ? <span className="cp-spinner" aria-hidden="true"></span> : <i className="bi bi-cloud-arrow-up"></i>} {label}
      </button>
    </div>
  );
}

// /create-post?course=id : a teacher adds a lecture to one of his courses
function NewLecture() {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const { user } = useSelector((state) => state.auth);
  const { courses } = useSelector((state) => state.course);
  const { losding: loading, isPostCreated } = useSelector((state) => state.post);
  const initialCourse = useSearchParams().get("course") ?? "";

  const [form, setForm] = useState({
    course: initialCourse,
    title: "",
    description: "",
    type: "video",
    order: "",
    isFreePreview: false,
    maxViews: "0",
    price: "0",
    chapters: "",
    assignmentInstructions: "",
    dueDate: "",
    maxScore: "10",
  });
  const [file, setFile] = useState(null);
  const set = (name) => (e) =>
    setForm((f) => ({ ...f, [name]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const chooseType = (type) => {
    setForm((f) => ({ ...f, type }));
    // a file of the old type would be refused
    setFile(null);
  };

  // the admin may add lectures to any course, a teacher to his own
  useEffect(() => {
    if (user) dispatch(fetchCourses(user.isAdmin ? {} : { teacher: user._id }));
  }, [dispatch, user]);

  useEffect(() => {
    if (isPostCreated) router.push(`/courses/${form.course}`);
  }, [isPostCreated, router, form.course]);

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (!form.course) return toast.error(t("lecture.courseRequired"));
    if (form.title.trim() === "") return toast.error(t("create.titleRequired"));
    if (form.description.trim() === "") return toast.error(t("create.descRequired"));
    if (!file) return toast.error(t("lecture.fileRequired"));
    const formData = new FormData();
    formData.append("image", file);
    for (const [name, value] of Object.entries(form)) {
      if (value !== "") formData.append(name, String(value));
    }
    dispatch(createPost(formData));
  };

  const course = courses.find((c) => c._id === form.course);
  const top = (
    <PageTop
      eyebrow={t("header.newLecture")}
      icon="bi-camera-video"
      title={t("create.lessonTitle")}
      text={t("teacher.lectureText")}
      back={course ? { href: `/courses/${course._id}`, label: course.title } : { href: "/teacher-dashboard", label: t("dash.menu") }}
    >
      {course && <Fact icon="bi-collection-play-fill" value={course.title} label={t("lecture.course")} />}
    </PageTop>
  );

  if (courses.length === 0) {
    return (
      <section className="ui-page cp">
        {top}
        <div className="ui-body">
          <p className="ui-empty ui-empty-box">
            <i className="bi bi-collection"></i> {t("lecture.noCourses")}{" "}
            <Link href="/create-course" className="ui-btn ui-btn-primary">
              <i className="bi bi-plus-circle"></i> {t("header.newCourse")}
            </Link>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="ui-page cp">
      {top}
      <div className="ui-body ui-in">
        <form onSubmit={formSubmitHandler} className="ui-form cp-form">
          <div className="ui-card">
            <div className="ui-form">
              <FormGroup icon="bi-card-heading" title={t("teacher.lectureInfo")}>
                <Field label={t("lecture.course")} full>
                  <select value={form.course} onChange={set("course")}>
                    <option value="" disabled>
                      {t("lecture.chooseCourse")}
                    </option>
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("create.lessonTitlePh")} full>
                  <input value={form.title} onChange={set("title")} type="text" />
                </Field>
                <Field label={t("create.lessonDescPh")} full>
                  <textarea value={form.description} onChange={set("description")} rows="4"></textarea>
                </Field>
              </FormGroup>

              <FormGroup icon="bi-file-earmark-play" title={t("teacher.media")}>
                <Field label={t("lecture.type")} full as="div">
                  <span className="ui-seg">
                    {["video", "audio", "pdf"].map((type) => (
                      <button key={type} type="button" className={form.type === type ? "on" : ""} onClick={() => chooseType(type)}>
                        <i className={`bi ${typeIcons[type]}`}></i>
                        {t(`lecture.type${type === "pdf" ? "Pdf" : type === "audio" ? "Audio" : "Video"}`)}
                      </button>
                    ))}
                  </span>
                </Field>
                <FileDrop
                  key={form.type}
                  accept={accepts[form.type]}
                  file={file}
                  onChange={setFile}
                  label={t("lecture.file")}
                  hint={t("teacher.fileHint")}
                  icon={typeIcons[form.type]}
                />
                {form.type !== "pdf" && (
                  <Field label={t("lecture.chapters")} full>
                    <textarea value={form.chapters} onChange={set("chapters")} className="ltr" rows="3" placeholder={"00:00 ...\n05:30 ..."}></textarea>
                  </Field>
                )}
              </FormGroup>

              <FormGroup icon="bi-shield-lock" title={t("teacher.access")}>
                <Field label={t("lecture.order")}>
                  <input type="number" min="1" value={form.order} onChange={set("order")} className="ltr" />
                </Field>
                <Field label={t("buy.lecturePrice")} hint={t("buy.lecturePriceHint")}>
                  <input type="number" min="0" step="1" value={form.price} onChange={set("price")} className="ltr" />
                </Field>
                <Field label={t("protect.maxViews")} hint={t("protect.maxViewsHint")}>
                  <input type="number" min="0" max="100" value={form.maxViews} onChange={set("maxViews")} className="ltr" />
                </Field>
                <Check checked={form.isFreePreview} onChange={set("isFreePreview")} label={t("lecture.free")} />
              </FormGroup>

              <FormGroup icon="bi-journal-check" title={t("teacher.homeworkGroup")}>
                <Field label={t("lecture.assignment")} full>
                  <textarea value={form.assignmentInstructions} onChange={set("assignmentInstructions")} rows="3"></textarea>
                </Field>
                <Field label={t("lecture.dueDate")}>
                  <input type="date" value={form.dueDate} onChange={set("dueDate")} />
                </Field>
                <Field label={t("grades.fullMark")}>
                  <input type="number" min="1" max="1000" value={form.maxScore} onChange={set("maxScore")} className="ltr" />
                </Field>
              </FormGroup>
            </div>
          </div>
          {loading && <Loader label={t("teacher.uploading")} />}
          <SubmitBar busy={loading} label={t("create.postLesson")} hint={t("teacher.lectureFoot")} />
        </form>
      </div>
    </section>
  );
}

// /create-student-post?lesson=id : a student answers a lecture's homework
function NewAnswer() {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const lessonId = useSearchParams().get("lesson");
  const { post } = useSelector((state) => state.post);
  const { student } = useSelector((state) => state.authstudent);
  const { studentPostLosding: loading, isStudentPostCreated } = useSelector((state) => state.poststudent);
  const lesson = post?._id === lessonId ? post : null;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);

  useEffect(() => {
    if (lessonId) dispatch(fetchSinglePost(lessonId));
  }, [dispatch, lessonId]);

  useEffect(() => {
    if (isStudentPostCreated) router.push(`/posts/details/${lessonId}`);
  }, [isStudentPostCreated, router, lessonId, student]);

  const top = (
    <PageTop
      eyebrow={t("lecture.submitAnswer")}
      icon="bi-journal-arrow-up"
      title={t("create.answerTitle")}
      text={lesson ? t("answer.forLecture", { title: lesson.title }) : t("student.answerText")}
      back={lessonId ? { href: `/posts/details/${lessonId}`, label: lesson?.title ?? t("lecture.back") } : { href: "/dashboard", label: t("dash.menu") }}
    />
  );

  if (!lessonId) {
    return (
      <section className="ui-page cp">
        {top}
        <div className="ui-body">
          <p className="ui-empty ui-empty-box">
            <i className="bi bi-journal"></i> {t("answer.chooseLecture")}{" "}
            <Link href="/my-courses" className="ui-btn ui-btn-primary">
              {t("header.myCourses")}
            </Link>
          </p>
        </div>
      </section>
    );
  }

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (title.trim() === "") return toast.error(t("create.titleRequired"));
    if (description.trim() === "") return toast.error(t("create.descRequired"));
    if (!file) return toast.error(t("create.fileRequired"));
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("description", description);
    formData.append("lesson", lessonId);
    dispatch(createStudentPost(formData));
  };

  return (
    <section className="ui-page cp">
      {top}
      <div className="ui-body ui-in">
        <form onSubmit={formSubmitHandler} className="ui-form cp-form">
          {lesson?.assignment?.instructions && (
            <p className="ui-note cp-note">
              <i className="bi bi-journal-text"></i>
              <span>{lesson.assignment.instructions}</span>
            </p>
          )}
          <div className="ui-card">
            <div className="ui-form">
              <FormGroup icon="bi-pencil-square" title={t("create.answerTitle")}>
                <Field label={t("create.answerTitlePh")} full>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} type="text" />
                </Field>
                <Field label={t("create.answerDescPh")} full>
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows="5"></textarea>
                </Field>
                <FileDrop file={file} onChange={setFile} label={t("details.selectFile")} hint={t("teacher.fileHint")} />
              </FormGroup>
            </div>
          </div>
          {loading && <Loader label={t("teacher.uploading")} />}
          <SubmitBar busy={loading} label={t("create.postAnswer")} hint={t("student.answerFoot")} />
        </form>
      </div>
    </section>
  );
}

export default function CreatePostForm({ kind }) {
  return kind === "answer" ? <NewAnswer /> : <NewLecture />;
}
