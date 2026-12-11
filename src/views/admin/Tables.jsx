"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import AdminTable, { DeleteCell, PersonCell, ViewCell } from "./AdminTable";
import "./reports.css";
import { confirmAction, confirmDelete } from "@/utils/swal";
import {
  deleteProfile,
  getAllUsersProfiles,
  setUserRole,
  toggleTeacherApproval,
} from "@/redux/apiCalls/profileApicalls";
import {
  deleteStudentProfileByAdm,
  getAllStudentProfiles,
  resetStudentDevices,
} from "@/redux/apiCalls/studentProfileApicalls";
import { deletePost, getAllPosts } from "@/redux/apiCalls/postApicalls";
import { deleteStudentPost, getAllStudentPosts } from "@/redux/apiCalls/postStudentApicalls";
import { deleteCategory, fetchCategories } from "@/redux/apiCalls/categoryApicalls";
import { deleteComment, fetchAllComments } from "@/redux/apiCalls/commentApicalls";
import {
  deleteStudentComment,
  fetchAllStudentComments,
} from "@/redux/apiCalls/studentCommentApicalls";
import { useT } from "@/i18n";
import { deleteCourse, fetchCourses } from "@/redux/apiCalls/courseApicalls";

// ask first, then dispatch the delete
function useConfirmedDelete(action, what) {
  const dispatch = useDispatch();
  const t = useT();
  return (id) =>
    confirmDelete(t("admin.confirmDelete", { what: t(what) })).then((isOk) => {
      if (isOk) dispatch(action(id));
    });
}

function ApprovalCell({ item }) {
  const dispatch = useDispatch();
  const t = useT();
  if (item.isAdmin) {
    return (
      <td>
        <span className="admin-badge admin-badge-admin">{t("admin.statusAdmin")}</span>
      </td>
    );
  }
  return (
    <td>
      <div>
        <span className={`admin-badge ${item.isApproved ? "admin-badge-ok" : "admin-badge-wait"}`}>
          {item.isApproved ? t("admin.approved") : t("admin.waitingBadge")}
        </span>
      </div>
      <div className="table-button-group">
        <button
          className={item.isApproved ? "admin-btn-soft-danger" : "admin-btn-ok"}
          onClick={() => dispatch(toggleTeacherApproval(item._id))}
        >
          {item.isApproved ? t("admin.stopAccess") : t("admin.approve")}
        </button>
      </div>
    </td>
  );
}

// "teacher", or "assistant of <teacher>"; teachers who have assistants can't become one
function RoleCell({ item, teachers }) {
  const dispatch = useDispatch();
  const t = useT();
  if (item.isAdmin) return <td>-</td>;
  const value = item.role === "assistant" ? String(item.assistantOf) : "teacher";
  const onChange = (e) => {
    const next = e.target.value;
    dispatch(
      setUserRole(item._id, next === "teacher" ? { role: "teacher" } : { role: "assistant", assistantOf: next })
    );
  };
  return (
    <td>
      <select value={value} onChange={onChange} className="create-post-input" style={{ margin: 0 }}>
        <option value="teacher">{t("admin.roleTeacher")}</option>
        {teachers
          .filter((teacher) => teacher._id !== item._id)
          .map((teacher) => (
            <option key={teacher._id} value={teacher._id}>
              {t("admin.assistantOf", { name: teacher.username })}
            </option>
          ))}
      </select>
    </td>
  );
}

export function UsersTable() {
  const dispatch = useDispatch();
  const { profiles, isProfileDeleted } = useSelector((state) => state.profile);
  const remove = useConfirmedDelete(deleteProfile, "admin.what.user");
  const teachers = profiles.filter((p) => p.role !== "assistant");

  useEffect(() => {
    dispatch(getAllUsersProfiles());
  }, [dispatch, isProfileDeleted]);

  return (
    <AdminTable
      pageTitle="admin.page.teachers"
      tableTitle="admin.table.teachers"
      headers={["col.count", "col.teacher", "col.email", "col.status", "col.role", "col.profile", "col.delete"]}
    >
      {profiles?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <PersonCell photo={item.profilePhoto?.url} name={item.username} />
          <td>{item.email}</td>
          <ApprovalCell item={item} />
          <RoleCell item={item} teachers={teachers} />
          <ViewCell href={`/profile/${item._id}`} label="admin.viewProfile" />
          {item.isAdmin ? (
            <td>-</td>
          ) : (
            <DeleteCell label="admin.deleteUser" onClick={() => remove(item._id)} />
          )}
        </tr>
      ))}
    </AdminTable>
  );
}

// how many devices the student logged in from, with "reset" (to log in from a new phone)
function DevicesCell({ item }) {
  const dispatch = useDispatch();
  const t = useT();
  const devices = item.devices ?? [];
  const reset = () =>
    confirmAction(t("protect.resetConfirm", { name: item.studentname }), t("protect.reset")).then((isOk) => {
      if (isOk) dispatch(resetStudentDevices(item._id));
    });
  return (
    <td>
      <div title={devices.map((d) => d.label).join(", ")}>{t("protect.devicesCount", { n: devices.length })}</div>
      {item.suspended && (
        <div className="rep-chip rep-chip-red" title={item.suspended.reason}>
          {t("reports.suspendedTag")}
        </div>
      )}
      {devices.length > 0 && (
        <div className="table-button-group" style={{ marginTop: "4px" }}>
          <button className="admin-btn-soft-danger" onClick={reset}>{t("protect.reset")}</button>
        </div>
      )}
    </td>
  );
}

export function StudentsTable() {
  const dispatch = useDispatch();
  const t = useT();
  const { studentProfs, isStudentProfileDeleted } = useSelector((state) => state.studentprofile);
  const remove = useConfirmedDelete(deleteStudentProfileByAdm, "admin.what.student");

  useEffect(() => {
    dispatch(getAllStudentProfiles());
  }, [dispatch, isStudentProfileDeleted]);

  return (
    <AdminTable
      pageTitle="admin.page.students"
      tableTitle="admin.table.students"
      headers={["col.count", "col.student", "col.email", "col.mobile", "wallet.colWallet", "protect.colDevices", "report.title", "col.profile", "col.delete"]}
    >
      {studentProfs?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <PersonCell photo={item.profilePhoto?.url} name={item.studentname} />
          <td>{item.email}</td>
          <td>{item.phone ?? "-"}</td>
          <td>
            <div className="table-button-group">
              <button>
                <Link href={`/admin-dashboard/wallets/${item._id}`}>{t("wallet.open")}</Link>
              </button>
            </div>
          </td>
          <DevicesCell item={item} />
          <ViewCell href={`/report-card/${item._id}`} label="report.open" />
          <ViewCell href={`/studentprofile/${item._id}`} label="admin.viewProfile" />
          <DeleteCell label="admin.deleteUser" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}

export function PostsTable() {
  const dispatch = useDispatch();
  const { posts } = useSelector((state) => state.post);
  const remove = useConfirmedDelete(deletePost, "admin.what.post");

  useEffect(() => {
    dispatch(getAllPosts());
  }, [dispatch]);

  return (
    <AdminTable
      pageTitle="admin.page.lessons"
      tableTitle="admin.table.lessons"
      headers={["col.count", "col.teacher", "col.lesson", "col.course", "col.profile", "col.delete"]}
    >
      {posts?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <PersonCell photo={item.user?.profilePhoto?.url} name={item.user?.username} />
          <td>{item.title}</td>
          <td>{item.course?.title ?? "-"}</td>
          <ViewCell href={`/posts/details/${item._id}`} label="admin.viewPost" />
          <DeleteCell label="admin.deletePost" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}

export function StudentsPostsTable() {
  const dispatch = useDispatch();
  const { studentposts } = useSelector((state) => state.poststudent);
  const remove = useConfirmedDelete(deleteStudentPost, "admin.what.post");

  useEffect(() => {
    dispatch(getAllStudentPosts());
  }, [dispatch]);

  return (
    <AdminTable
      pageTitle="admin.page.answers"
      tableTitle="admin.table.answers"
      headers={["col.count", "col.student", "col.answer", "col.profile", "col.delete"]}
    >
      {studentposts?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <PersonCell photo={item.student?.profilePhoto?.url} name={item.student?.studentname} />
          <td>{item.title}</td>
          <ViewCell href={`/posts/student-post-details/${item._id}`} label="admin.viewPost" />
          <DeleteCell label="admin.deletePost" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}

export function CategoriesTable() {
  const dispatch = useDispatch();
  const { categories } = useSelector((state) => state.category);
  const remove = useConfirmedDelete(deleteCategory, "admin.what.subject");

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  return (
    <AdminTable
      pageTitle="admin.page.subjects"
      tableTitle="admin.table.subjects"
      headers={["col.count", "col.subject", "col.delete"]}
    >
      {categories?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <td>
            <b className="subject-title">{item.title}</b>
          </td>
          <DeleteCell grouped label="admin.deleteSubject" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}

// comments students wrote on lessons
export function StudentCommentsTable() {
  const dispatch = useDispatch();
  const { comments } = useSelector((state) => state.comment);
  const remove = useConfirmedDelete(deleteComment, "admin.what.comment");

  useEffect(() => {
    dispatch(fetchAllComments());
  }, [dispatch]);

  return (
    <AdminTable
      pageTitle="admin.page.studentComments"
      tableTitle="admin.table.comments"
      headers={["col.count", "col.student", "col.comment", "col.delete"]}
    >
      {comments?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <PersonCell photo={item.student?.profilePhoto?.url} name={item.student?.studentname} />
          <td>{item.text}</td>
          <DeleteCell grouped label="admin.deleteComment" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}

// comments teachers wrote on student answers
export function TeacherCommentsTable() {
  const dispatch = useDispatch();
  const { studentcomments } = useSelector((state) => state.studentcomment);
  const remove = useConfirmedDelete(deleteStudentComment, "admin.what.comment");

  useEffect(() => {
    dispatch(fetchAllStudentComments());
  }, [dispatch]);

  return (
    <AdminTable
      pageTitle="admin.page.teacherComments"
      tableTitle="admin.table.comments"
      headers={["col.count", "col.teacher", "col.comment", "col.delete"]}
    >
      {studentcomments?.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <PersonCell photo={item.user?.profilePhoto?.url} name={item.user?.username} />
          <td>{item.text}</td>
          <DeleteCell grouped label="admin.deleteComment" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}

export function CoursesTable() {
  const dispatch = useDispatch();
  const t = useT();
  const { courses } = useSelector((state) => state.course);
  const remove = useConfirmedDelete(deleteCourse, "admin.what.course");

  useEffect(() => {
    dispatch(fetchCourses());
  }, [dispatch]);

  return (
    <AdminTable
      pageTitle="admin.page.courses"
      tableTitle="admin.table.courses"
      headers={["col.count", "col.course", "col.teacher", "col.lectures", "col.students", "col.price", "col.open", "col.delete"]}
      empty={courses.length === 0 ? "courses.none" : null}
    >
      {courses.map((item, index) => (
        <tr key={item._id}>
          <td>{index + 1}</td>
          <td>
            <b>{item.title}</b>
            <br />
            <small>{item.category}</small>
          </td>
          <PersonCell photo={item.teacher?.profilePhoto?.url} name={item.teacher?.username} />
          <td>{item.lessonsCount}</td>
          <td>{item.studentsCount}</td>
          <td>{item.price > 0 ? t("courses.price", { price: item.price }) : t("courses.free")}</td>
          <ViewCell href={`/courses/${item._id}`} label="admin.viewCourse" />
          <DeleteCell label="admin.deletePost" onClick={() => remove(item._id)} />
        </tr>
      ))}
    </AdminTable>
  );
}
