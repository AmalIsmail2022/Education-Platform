"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import "./admindashboard.css";
import "./admin-theme.css";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import AdminSidebar from "./AdminSidebar";
import { AdminHero } from "./AdminTable";
import { createCategory, fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { fetchAllComments } from "@/redux/apiCalls/commentApicalls";
import { fetchAllStudentComments } from "@/redux/apiCalls/studentCommentApicalls";
import { getAllUsersProfiles } from "@/redux/apiCalls/profileApicalls";
import { getAllStudentProfiles } from "@/redux/apiCalls/studentProfileApicalls";
import { getAllPosts } from "@/redux/apiCalls/postApicalls";
import { getAllStudentPosts } from "@/redux/apiCalls/postStudentApicalls";
import { fetchTerms } from "@/redux/apiCalls/termApicalls";
import { fetchCourses } from "@/redux/apiCalls/courseApicalls";
import { useT } from "@/i18n";

function AddCategory() {
  const dispatch = useDispatch();
  const t = useT();
  const [title, setTitle] = useState("");
  // the subject's name on the Arabic site (optional)
  const [titleAr, setTitleAr] = useState("");

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (title.trim() === "") return toast.error(t("admin.subjectRequired"));
    dispatch(createCategory({ title, titleAr: titleAr.trim() }));
    setTitle("");
    setTitleAr("");
  };

  return (
    <>
      <div>
        <h1 className="admin-sidebar-title">{t("admin.addSubject")}</h1>
      </div>
      <div className="add-category">
        <form onSubmit={formSubmitHandler} className="add-category-form">
          <div className="add-category-form-group">
            <label htmlFor="title">{t("admin.subjectTitle")}</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              type="text"
              id="title"
              placeholder={t("admin.subjectTitlePh")}
            />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="titleAr">{t("admin.subjectTitleAr")}</label>
            <input
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              type="text"
              id="titleAr"
              dir="rtl"
              lang="ar"
              placeholder={t("admin.subjectTitleArPh")}
            />
          </div>
          <button type="submit" className="add-category-btn">
            {t("admin.addSubject")}
          </button>
        </form>
      </div>
    </>
  );
}

function Card({ title, count, href, linkText, icon, wide = false }) {
  return (
    <div className={wide ? "admin-main-card1" : "admin-main-card"}>
      <div className="admin-card-icon">
        <i className={icon}></i>
      </div>
      <h5 className="admin-card-title">{title}</h5>
      <div className="admin-card-count">{count}</div>
      <div className="admin-card-link-wrapper">
        <Link className="admin-card-link" href={href}>
          {linkText} <i className="bi bi-arrow-right admin-card-arrow" aria-hidden="true"></i>
        </Link>
      </div>
    </div>
  );
}

function AdminMain() {
  const dispatch = useDispatch();
  const t = useT();
  const { categories } = useSelector((state) => state.category);
  const { profiles } = useSelector((state) => state.profile);
  const { studentProfs } = useSelector((state) => state.studentprofile);
  const { posts } = useSelector((state) => state.post);
  const { studentposts } = useSelector((state) => state.poststudent);
  const { comments } = useSelector((state) => state.comment);
  const { studentcomments } = useSelector((state) => state.studentcomment);
  const pendingTeachers = profiles.filter((p) => !p.isAdmin && !p.isApproved).length;
  const { terms } = useSelector((state) => state.term);
  const currentTerm = terms.find((term) => term.isCurrent);
  const { courses } = useSelector((state) => state.course);

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchAllComments());
    dispatch(fetchAllStudentComments());
    dispatch(getAllUsersProfiles());
    dispatch(getAllStudentProfiles());
    dispatch(getAllPosts());
    dispatch(getAllStudentPosts());
    dispatch(fetchTerms());
    dispatch(fetchCourses());
  }, [dispatch]);

  return (
    <div className="admin-main">
      <div className="admin-main-header">
        <h1 className="admin-sidebar-title">{t("admin.accounts")}</h1>

        <div className="card-wrapper1">
          <div className="admin-card-grid">
            <Card title={t("admin.teachers")} count={pendingTeachers ? `${profiles.length} (${t("admin.waiting", { n: pendingTeachers })})` : profiles.length} href="/admin-dashboard/users-table" linkText={t("admin.allTeachers")} icon="bi bi-person-video" />
            <Card title={t("admin.students")} count={studentProfs.length} href="/admin-dashboard/students-table" linkText={t("admin.allStudents")} icon="bi bi-person-vcard-fill" />
          </div>
          <div>
            <h1 className="admin-sidebar-title">{t("admin.posts")}</h1>
          </div>
          <div className="admin-card-grid">
            <Card title={t("admin.courses")} count={t("admin.coursesCount", { n: courses.length })} href="/admin-dashboard/courses-table" linkText={t("admin.allCourses")} icon="bi bi-collection-play" />
            <Card title={t("admin.lessons")} count={posts.length} href="/admin-dashboard/posts-table" linkText={t("admin.allLessons")} icon="bi bi-fast-forward-btn" />
            <Card title={t("admin.answers")} count={studentposts.length} href="/admin-dashboard/students-posts-table" linkText={t("admin.allAnswers")} icon="bi bi-file-post-fill" />
          </div>
        </div>
        <div className="card-wrapper2">
          <div>
            <h1 className="admin-sidebar-title">{t("admin.termsSection")}</h1>
          </div>
          <div className="admin-card-grid">
            <Card wide title={t("admin.currentTerm")} count={currentTerm?.name ?? t("admin.noCurrentTerm")} href="/admin-dashboard/terms" linkText={t("admin.allTerms")} icon="bi bi-calendar3" />
            <Card wide title={t("admin.nav.classes")} count={t("admin.classesCount", { n: currentTerm?.classesCount ?? 0 })} href="/admin-dashboard/classes" linkText={t("admin.allClasses")} icon="bi bi-people-fill" />
          </div>
          <div>
            <h1 className="admin-sidebar-title">{t("admin.subjectsSection")}</h1>
          </div>
          <div className="admin-card-grid">
            <Card wide title={t("admin.subjectsSection")} count={t("admin.subjectsCount", { n: categories.length })} href="/admin-dashboard/categories-table" linkText={t("admin.allSubjects")} icon="bi bi-card-list" />
          </div>
          <div>
            <h1 className="admin-sidebar-title">{t("admin.commentsSection")}</h1>
          </div>
          <div className="admin-card-grid">
            <Card wide title={t("admin.teacherComments")} count={t("admin.commentsCount", { n: studentcomments.length })} href="/admin-dashboard/comments-table" linkText={t("admin.allTeacherComments")} icon="bi bi-chat-left-text" />
            <Card wide title={t("admin.studentComments")} count={t("admin.commentsCount", { n: comments.length })} href="/admin-dashboard/students-comments-table" linkText={t("admin.allStudentComments")} icon="bi bi-chat-left-text-fill" />
          </div>
        </div>
      </div>
      <AddCategory />
    </div>
  );
}

export default function AdminDashboard() {
  const t = useT();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div>
      <AdminHero title={t("admin.dashboard")} />
      <section className="admin-dashboard admin-area">
        <AdminSidebar />
        <AdminMain />
      </section>
    </div>
  );
}
