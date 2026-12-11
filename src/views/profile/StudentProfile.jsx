"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import "./profile.css";
import { useDispatch, useSelector } from "react-redux";
import Loader from "@/components/loader/Loader";
import StudentPostItem from "@/components/posts/StudentPostItem";
import UpdateProfileForm from "./UpdateProfileForm";
import { confirmDelete } from "@/utils/swal";
import {
  deleteStudentProfile,
  getStudentProfile,
  updateStudentProfile,
  uploadStudentProfilePhoto,
} from "@/redux/apiCalls/studentProfileApicalls";
import { logoutStudent } from "@/redux/apiCalls/studentApicalls";
import { fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { toast } from "react-toastify";
import "@/views/report/parent.css";
import "./student-profile.css";
import { Fact, PageTop, Panel } from "@/components/ui-page/UiPage";
import { coverOf } from "@/lib/covers";
import { useDates, usePick, useT } from "@/i18n";

export default function StudentProfile() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const pick = usePick();
  const { date } = useDates();
  const { id } = useParams();
  const { studentProf, isStudentProfileDeleted } = useSelector(
    (state) => state.studentprofile
  );
  const { student } = useSelector((state) => state.authstudent);
  const { categories } = useSelector((state) => state.category);
  const [showUpdate, setShowUpdate] = useState(false);
  const [file, setFile] = useState(null);
  const isOwner = student && student._id === studentProf?._id;

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  useEffect(() => {
    dispatch(getStudentProfile(id));
    window.scrollTo(0, 0);
  }, [dispatch, id]);

  useEffect(() => {
    if (isStudentProfileDeleted) router.push("/");
  }, [router, isStudentProfileDeleted]);

  const deleteAccountHandler = () => {
    confirmDelete(t("profile.deleteText")).then((isOk) => {
      if (isOk) {
        dispatch(deleteStudentProfile(student._id));
        dispatch(logoutStudent());
      }
    });
  };

  // the store still holds the previously opened profile until this one loads
  const current = studentProf?._id === id ? studentProf : null;
  // the student's two subjects, when they exist among the academy subjects
  const subjects = categories.filter(
    (c) => c.title === current?.category1 || c.title === current?.category2
  );

  const uploadPhoto = (e) => {
    e.preventDefault();
    if (!file) return toast.warning(t("common.noFile"));
    const formData = new FormData();
    formData.append("image", file);
    dispatch(uploadStudentProfilePhoto(formData));
  };

  return (
    <section className="ui-page sp">
      <PageTop
        eyebrow={t("profile.studentTitle")}
        icon="bi-person-badge"
        title={<span className="ui-grad">{current?.studentname ?? "…"}</span>}
        text={current?.bio || t("student.profileText")}
        back={isOwner ? { href: "/dashboard", label: t("dash.menu") } : null}
      >
        {current && (
          <Fact icon="bi-people-fill" value={current.currentClass?.name ?? "—"} label={current.currentClass?.term?.name ?? t("profile.noClass")} />
        )}
        {current?.posts && <Fact icon="bi-journal-text" value={current.posts.length} label={t("student.answersCount")} />}
      </PageTop>

      <div className="ui-body">
        {!current ? (
          <Loader label={t("common.loading")} />
        ) : (
          <div className="ui-in">
            <div className="pd-profile">
              <div className="pd-profile-top">
                <div className="sp-avatar-wrap">
                  <img className="pd-avatar sp-avatar" src={file ? URL.createObjectURL(file) : current.profilePhoto?.url} alt="" />
                  {isOwner && (
                    <label htmlFor="sp-photo" className="sp-photo-btn" title={t("profile.choosePhoto")}>
                      <i className="bi bi-camera-fill"></i>
                    </label>
                  )}
                </div>
                <div className="pd-profile-name">
                  <h2>{current.studentname}</h2>
                  <div className="pd-tags">
                    <span className="pd-tag">
                      <i className="bi bi-people"></i> {t("report.class")}: {current.currentClass?.name ?? t("profile.noClass")}
                    </span>
                    {current.currentClass?.term?.name && (
                      <span className="pd-tag">
                        <i className="bi bi-calendar3"></i> {current.currentClass.term.name}
                      </span>
                    )}
                    <span className="pd-tag">
                      <i className="bi bi-calendar-check"></i> {t("student.joined")} {date(current.createdAt)}
                    </span>
                  </div>
                </div>
                {isOwner && (
                  <div className="sp-actions">
                    <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShowUpdate(true)}>
                      <i className="bi bi-pencil-square"></i> {t("profile.update")}
                    </button>
                    <Link href={`/report-card/${current._id}`} className="ui-btn ui-btn-soft">
                      <i className="bi bi-file-earmark-text"></i> {t("report.menu")}
                    </Link>
                  </div>
                )}
              </div>
              {isOwner && (
                <form onSubmit={uploadPhoto} className={`sp-upload ${file ? "sp-upload-on" : ""}`}>
                  <input id="sp-photo" type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} hidden />
                  {file && (
                    <>
                      <span className="ui-muted">
                        <i className="bi bi-image"></i> {file.name}
                      </span>
                      <button type="submit" className="ui-btn ui-btn-soft">
                        <i className="bi bi-upload"></i> {t("common.upload")}
                      </button>
                    </>
                  )}
                </form>
              )}
              {current.bio && <p className="sp-bio">{current.bio}</p>}
            </div>

            <div className="ui-grid sp-grid">
              <Panel
                icon="bi-bookmark-star"
                title={t("profile.subjects", { name: current.studentname ?? "" })}
                count={subjects.length}
                empty={subjects.length === 0 && t("student.noSubjects")}
                emptyIcon="bi-bookmark"
                list={false}
              >
                <div className="sp-subjects">
                  {subjects.map((category) => (
                    <Link key={category._id} href={`/courses?category=${encodeURIComponent(category.title)}`} className="sp-subject">
                      <img src={coverOf({ category: category.title })} alt="" loading="lazy" />
                      <span>{pick(category, "title")}</span>
                    </Link>
                  ))}
                </div>
              </Panel>
            </div>

            {/* only the student and his teachers get the answers (they are private) */}
            {current.posts && (
              <>
                <h3 className="ui-section-title">
                  <span className="ui-chip">
                    <i className="bi bi-journal-text"></i>
                  </span>{" "}
                  {t("profile.answers", { name: current.studentname ?? "" })}
                </h3>
                {current.posts.length === 0 ? (
                  <p className="ui-empty ui-empty-box">
                    <i className="bi bi-inbox"></i> {t("student.noAnswers")}
                  </p>
                ) : (
                  <div className="sp-answers">
                    {current.posts.map((post) => (
                      <StudentPostItem key={post._id} studentpost={post} studentname={current.studentname} studentId={current._id} />
                    ))}
                  </div>
                )}
              </>
            )}

            {isOwner && (
              <div className="sp-danger">
                <button onClick={deleteAccountHandler} className="ui-btn sp-delete">
                  <i className="bi bi-trash3"></i> {t("profile.deleteAccount")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {showUpdate && (
        <UpdateProfileForm
          profile={studentProf}
          nameField="studentname"
          withPhone
          updateAction={updateStudentProfile}
          close={() => setShowUpdate(false)}
        />
      )}
    </section>
  );
}
