"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import "./profile.css";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import Loader from "@/components/loader/Loader";
import "@/components/courses/courses.css";
import "@/views/report/parent.css";
import "./student-profile.css";
import { CourseGrid } from "@/views/courses/CoursesPage";
import { fetchCourses } from "@/redux/apiCalls/courseApicalls";
import UpdateProfileForm from "./UpdateProfileForm";
import { confirmDelete } from "@/utils/swal";
import { Fact, PageTop } from "@/components/ui-page/UiPage";
import {
  deleteProfile,
  getUserProfile,
  updateProfile,
  uploadProfilePhoto,
} from "@/redux/apiCalls/profileApicalls";
import { logoutUser } from "@/redux/apiCalls/authApicalls";
import { useDates, useT } from "@/i18n";

// teacher profile: the student profile card (photo, tags, actions) and the teacher's courses
export default function Profile() {
  const dispatch = useDispatch();
  const router = useRouter();
  const t = useT();
  const { date } = useDates();
  const { id } = useParams();
  const { profile, isProfileDeleted } = useSelector((state) => state.profile);
  const { user } = useSelector((state) => state.auth);
  const loggedIn = useSelector((state) => !!state.auth.user || !!state.authstudent.student || !!state.authparent.parent);
  const { courses } = useSelector((state) => state.course);
  const [showUpdate, setShowUpdate] = useState(false);
  const [file, setFile] = useState(null);
  const isOwner = user && user._id === profile?._id;

  useEffect(() => {
    dispatch(getUserProfile(id));
    dispatch(fetchCourses({ teacher: id }));
    window.scrollTo(0, 0);
  }, [dispatch, id]);

  useEffect(() => {
    if (isProfileDeleted) router.push("/");
  }, [router, isProfileDeleted]);

  const deleteAccountHandler = () => {
    confirmDelete(t("profile.deleteText")).then((isOk) => {
      if (isOk) {
        dispatch(deleteProfile(user._id));
        dispatch(logoutUser());
      }
    });
  };

  const uploadPhoto = (e) => {
    e.preventDefault();
    if (!file) return toast.warning(t("common.noFile"));
    const formData = new FormData();
    formData.append("image", file);
    dispatch(uploadProfilePhoto(formData));
  };

  // the store still holds the previously opened profile until this one loads
  const current = profile?._id === id ? profile : null;
  const students = courses.reduce((n, c) => n + (c.studentsCount ?? 0), 0);
  const role = current?.isAdmin ? "admin" : current?.role === "assistant" ? "assistant" : "teacher";

  return (
    <section className="ui-page sp tp">
      <PageTop
        eyebrow={t("profile.teacherTitle")}
        icon="bi-person-video3"
        title={<span className="ui-grad">{current?.username ?? "…"}</span>}
        text={current?.bio || t("teacher.profileText")}
        back={isOwner ? { href: "/teacher-dashboard", label: t("dash.menu") } : null}
      >
        {current && <Fact icon="bi-collection-play-fill" value={courses.length} label={t("dash.courses")} />}
        {current && students > 0 && <Fact icon="bi-people-fill" value={students} label={t("teacher.students")} />}
        {current && !isOwner && loggedIn && (
          <Fact href={`/messages?to=user:${current._id}`} icon="bi-chat-dots-fill" value={t("messages.title")} label={t("teacher.sendMessage")} />
        )}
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
                    <label htmlFor="tp-photo" className="sp-photo-btn" title={t("profile.choosePhoto")}>
                      <i className="bi bi-camera-fill"></i>
                    </label>
                  )}
                </div>
                <div className="pd-profile-name">
                  <h2>{current.username}</h2>
                  <div className="pd-tags">
                    <span className="pd-tag">
                      <i className="bi bi-person-badge"></i> {t(`messages.role.${role}`)}
                    </span>
                    <span className="pd-tag">
                      <i className="bi bi-collection-play"></i> {t("teacher.coursesN", { n: courses.length })}
                    </span>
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
                    {user.role !== "assistant" && (
                      <Link href="/create-course" className="ui-btn ui-btn-soft">
                        <i className="bi bi-plus-circle"></i> {t("header.newCourse")}
                      </Link>
                    )}
                  </div>
                )}
              </div>
              {isOwner && (
                <form onSubmit={uploadPhoto} className={`sp-upload ${file ? "sp-upload-on" : ""}`}>
                  <input id="tp-photo" type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} hidden />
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

            <h3 className="ui-section-title tp-title">
              <span className="ui-chip">
                <i className="bi bi-collection-play"></i>
              </span>{" "}
              {t("profile.courses", { name: current.username ?? "" })}
              {courses.length > 0 && <span className="ui-count">{courses.length}</span>}
            </h3>
            <CourseGrid courses={courses} empty="courses.none" />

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
        <UpdateProfileForm profile={profile} nameField="username" updateAction={updateProfile} close={() => setShowUpdate(false)} />
      )}
    </section>
  );
}
