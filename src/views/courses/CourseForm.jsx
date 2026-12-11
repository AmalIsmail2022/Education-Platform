"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "@/views/create-post/createpost.css";
import "@/components/courses/courses.css";
import "@/views/post-details/updatepost.css";
import "@/views/report/parent.css";
import "./course-form.css";
import { createCourse, updateCourse } from "@/redux/apiCalls/courseApicalls";
import { fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { fetchClasses } from "@/redux/apiCalls/classApicalls";
import { getAllUsersProfiles } from "@/redux/apiCalls/profileApicalls";
import { homeroomCandidates } from "@/views/admin/ClassesPage";
import { Check, Field, FileDrop, FormGroup, PageTop } from "@/components/ui-page/UiPage";
import { coverOf } from "@/lib/covers";
import { useLang, usePick, useT } from "@/i18n";

// title, description, subject, price and class: shared by "new course" and "edit course"
function useCourseFields(course) {
  const [fields, setFields] = useState({
    title: course?.title ?? "",
    description: course?.description ?? "",
    titleAr: course?.titleAr ?? "",
    descriptionAr: course?.descriptionAr ?? "",
    category: course?.category ?? "",
    price: String(course?.price ?? 0),
    // days a bought course stays open; 0 = for ever
    accessDays: String(course?.accessDays ?? 0),
    classGroup: course?.classGroup?._id ?? "",
    sequential: !!course?.sequential,
    // report card: homework share in %, quizzes get the rest
    homeworkWeight: String(course?.gradeWeights?.assignments ?? 60),
  });
  const set = (name) => (e) =>
    setFields((f) => ({ ...f, [name]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  return [fields, set];
}

function checkFields(fields, t) {
  if (fields.title.trim().length < 3) return t("courseForm.titleRequired");
  if (fields.description.trim().length < 10) return t("courseForm.descRequired");
  if (!fields.category) return t("courseForm.subjectRequired");
  const weight = Number(fields.homeworkWeight);
  if (!Number.isInteger(weight) || weight < 0 || weight > 100) return t("report.weightInvalid");
  return null;
}

// what the API stores: { assignments, quizzes } adding up to 100
const weightsOf = (fields) => {
  const assignments = Number(fields.homeworkWeight);
  return { assignments, quizzes: 100 - assignments };
};

function CourseFields({ fields, set }) {
  const t = useT();
  const pick = usePick();
  const dispatch = useDispatch();
  const { categories } = useSelector((state) => state.category);
  const { classes } = useSelector((state) => state.classgroup);

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchClasses());
  }, [dispatch]);

  const homework = Math.min(100, Math.max(0, Number(fields.homeworkWeight) || 0));

  return (
    <>
      <FormGroup icon="bi-card-heading" title={t("teacher.basics")}>
        <Field label={t("courseForm.title")} full>
          <input value={fields.title} onChange={set("title")} />
        </Field>
        <Field label={t("courseForm.description")} full>
          <textarea value={fields.description} onChange={set("description")} rows="4"></textarea>
        </Field>
        <Field label={t("common.selectSubject")} full>
          <select value={fields.category} onChange={set("category")}>
            <option value="" disabled>
              {t("common.selectSubject")}
            </option>
            {categories.map((c) => (
              <option key={c._id} value={c.title}>
                {pick(c, "title")}
              </option>
            ))}
          </select>
        </Field>
      </FormGroup>

      <FormGroup icon="bi-translate" title={t("teacher.arabic")} text={t("courseForm.arabicLabel")}>
        <Field label={t("courseForm.titleAr")} full>
          <input value={fields.titleAr} onChange={set("titleAr")} dir="rtl" lang="ar" />
        </Field>
        <Field label={t("courseForm.descriptionAr")} full>
          <textarea value={fields.descriptionAr} onChange={set("descriptionAr")} rows="3" dir="rtl" lang="ar"></textarea>
        </Field>
      </FormGroup>

      <FormGroup icon="bi-tag" title={t("teacher.pricing")}>
        <Field label={t("courseForm.price")}>
          <input type="number" min="0" step="1" value={fields.price} onChange={set("price")} className="ltr" />
        </Field>
        <Field label={t("courseForm.accessDays")} hint={t("courseForm.accessDaysHint")}>
          <input type="number" min="0" max="3650" step="1" value={fields.accessDays} onChange={set("accessDays")} className="ltr" />
        </Field>
      </FormGroup>

      <FormGroup icon="bi-mortarboard" title={t("teacher.classGrading")}>
        <Field label={t("courseForm.class")}>
          <select value={fields.classGroup} onChange={set("classGroup")}>
            <option value="">{t("courseForm.noClass")}</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("report.weightLabel")} hint={t("report.weightHint", { quizzes: 100 - homework })}>
          <input type="number" min="0" max="100" step="5" value={fields.homeworkWeight} onChange={set("homeworkWeight")} className="ltr" />
          <span className="cf-weights" aria-hidden="true">
            <span style={{ width: `${homework}%` }}></span>
          </span>
        </Field>
        <Check full checked={fields.sequential} onChange={set("sequential")} label={t("progress.sequentialLabel")} hint={t("progress.sequentialHint")} />
      </FormGroup>
    </>
  );
}

// the course card as students will see it, updated while typing
function CoursePreview({ fields, cover }) {
  const t = useT();
  const lang = useLang();
  const { categories } = useSelector((state) => state.category);
  const pick = usePick();
  const coverUrl = useMemo(() => (cover ? URL.createObjectURL(cover) : null), [cover]);
  useEffect(() => () => coverUrl && URL.revokeObjectURL(coverUrl), [coverUrl]);
  const subject = categories.find((c) => c.title === fields.category);
  const title = (lang === "ar" && fields.titleAr.trim()) || fields.title.trim() || t("teacher.previewTitle");
  const description = (lang === "ar" && fields.descriptionAr.trim()) || fields.description.trim() || t("teacher.previewText");
  const price = Number(fields.price) || 0;
  return (
    <div className="cf-preview">
      <span className="ui-label">
        <i className="bi bi-eye"></i> {t("teacher.preview")}
      </span>
      <article className="pd-course cf-card">
        <div className="pd-course-cover">
          <img src={coverUrl ?? coverOf({ category: fields.category, title: fields.title })} alt="" />
          <span className="pd-course-pct">{price ? t("wallet.egp", { n: price }) : t("teacher.free")}</span>
        </div>
        <div className="pd-course-body">
          {subject && <span className="cf-subject">{pick(subject, "title")}</span>}
          <h4>{title}</h4>
          <p className="cf-desc">{description}</p>
        </div>
      </article>
    </div>
  );
}

// /create-course
export default function CourseForm() {
  const t = useT();
  const dispatch = useDispatch();
  const router = useRouter();
  const { user } = useSelector((state) => state.auth);
  const [fields, set] = useCourseFields(null);
  const [cover, setCover] = useState(null);
  const [saving, setSaving] = useState(false);

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    const problem = checkFields(fields, t);
    if (problem) return toast.error(problem);
    const formData = new FormData();
    const { homeworkWeight: _weight, ...rest } = fields;
    for (const [name, value] of Object.entries(rest)) formData.append(name, value);
    formData.append("gradeWeights", JSON.stringify(weightsOf(fields)));
    if (cover) formData.append("cover", cover);
    setSaving(true);
    const id = await dispatch(createCourse(formData));
    setSaving(false);
    if (id) router.push(`/courses/${id}`);
  };

  return (
    <section className="ui-page cf">
      <PageTop
        eyebrow={t("header.newCourse")}
        icon="bi-collection-play"
        title={t("courseForm.createTitle")}
        text={t("teacher.courseText")}
        back={user ? { href: "/teacher-dashboard", label: t("dash.menu") } : null}
      />
      <div className="ui-body ui-in">
        <form onSubmit={formSubmitHandler} className="ui-split">
          <div className="ui-form">
            <div className="ui-card">
              <div className="ui-form">
                <CourseFields fields={fields} set={set} />
                <FormGroup icon="bi-image" title={t("courseForm.cover")}>
                  <FileDrop accept="image/*" file={cover} onChange={setCover} label={t("details.selectFile")} hint={t("teacher.coverHint")} icon="bi-image" />
                </FormGroup>
              </div>
            </div>
            <div className="ui-form-foot">
              <small className="ui-hint">{t("teacher.courseFoot")}</small>
              <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                {saving ? <span className="cf-spinner" aria-hidden="true"></span> : <i className="bi bi-check2-circle"></i>} {t("courseForm.create")}
              </button>
            </div>
          </div>
          <aside className="ui-split-side">
            <CoursePreview fields={fields} cover={cover} />
          </aside>
        </form>
      </div>
    </section>
  );
}

// the "edit course" window on the course page
export function EditCourseForm({ course, close }) {
  const t = useT();
  const dispatch = useDispatch();
  const [fields, set] = useCourseFields(course);
  const { user } = useSelector((state) => state.auth);
  const { profiles } = useSelector((state) => state.profile);
  const [teacher, setTeacher] = useState(course.teacher?._id ?? course.teacher ?? "");
  // the admin may give the course to another teacher
  useEffect(() => {
    if (user?.isAdmin) dispatch(getAllUsersProfiles());
  }, [dispatch, user?.isAdmin]);

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    const problem = checkFields(fields, t);
    if (problem) return toast.error(problem);
    const { homeworkWeight: _weight, ...rest } = fields;
    const saved = await dispatch(
      updateCourse(course._id, {
        ...rest,
        gradeWeights: weightsOf(fields),
        price: Number(fields.price) || 0,
        accessDays: Number(fields.accessDays) || 0,
        classGroup: fields.classGroup || null,
        ...(user?.isAdmin && teacher ? { teacher } : {}),
      })
    );
    if (saved) close();
  };

  return (
    <div className="update-post">
      <form onSubmit={formSubmitHandler} className="update-post-form ui-form cf-modal">
        <abbr title={t("common.close")}>
          <i onClick={close} className="bi bi-x-circle-fill update-post-form-close"></i>
        </abbr>
        <h1 className="update-post-title">{t("courseForm.editTitle")}</h1>
        <CourseFields fields={fields} set={set} />
        {user?.isAdmin && (
          <FormGroup icon="bi-person-video3" title={t("col.teacher")}>
            <Field label={t("col.teacher")} full>
              <select value={teacher} onChange={(e) => setTeacher(e.target.value)}>
                {homeroomCandidates(profiles).map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.username}
                  </option>
                ))}
              </select>
            </Field>
          </FormGroup>
        )}
        <button type="submit" className="ui-btn ui-btn-primary">
          <i className="bi bi-save"></i> {t("courseForm.save")}
        </button>
      </form>
    </div>
  );
}
