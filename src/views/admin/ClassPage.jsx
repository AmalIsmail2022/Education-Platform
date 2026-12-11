"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "./school.css";
import AdminTable, { PersonCell } from "./AdminTable";
import { TeacherSelect, homeroomCandidates } from "./ClassesPage";
import { confirmDelete } from "@/utils/swal";
import { useT } from "@/i18n";
import { fetchClass, updateClass, updateClassStudents } from "@/redux/apiCalls/classApicalls";
import { getAllUsersProfiles } from "@/redux/apiCalls/profileApicalls";
import { getAllStudentProfiles } from "@/redux/apiCalls/studentProfileApicalls";
import ClassTimetable from "@/views/schedule/ClassTimetable";

// rename the class or change its homeroom teacher
function ClassDetailsForm({ group, teachers }) {
  const dispatch = useDispatch();
  const t = useT();
  const [name, setName] = useState(group.name);
  const [teacher, setTeacher] = useState(group.homeroomTeacher?._id ?? "");

  const formSubmitHandler = (e) => {
    e.preventDefault();
    if (name.trim() === "") return toast.error(t("classes.nameRequired"));
    dispatch(updateClass(group._id, { name, homeroomTeacher: teacher || null }));
  };

  return (
    <div className="add-category">
      <h2 className="add-category-title">
        {t("classes.details")} · {group.term?.name}
      </h2>
      <form onSubmit={formSubmitHandler} className="add-category-form">
        <div className="school-form-row">
          <div className="add-category-form-group">
            <label htmlFor="class-name">{t("classes.name")}</label>
            <input id="class-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="class-teacher">{t("classes.homeroom")}</label>
            <TeacherSelect id="class-teacher" value={teacher} onChange={setTeacher} teachers={teachers} />
          </div>
        </div>
        <button type="submit" className="add-category-btn">
          {t("classes.save")}
        </button>
      </form>
    </div>
  );
}

// tick students who aren't in this class yet and add them in one go
function AddStudents({ group, students }) {
  const dispatch = useDispatch();
  const t = useT();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState([]);

  const inClass = useMemo(() => new Set(group.students.map((s) => s._id)), [group.students]);
  const outside = students.filter((s) => !inClass.has(s._id));
  const query = search.trim().toLowerCase();
  const shown = outside.filter((s) =>
    [s.studentname, s.email, s.phone].some((v) => v?.toLowerCase().includes(query))
  );

  const toggle = (id) =>
    setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const add = async () => {
    if (await dispatch(updateClassStudents(group._id, { add: picked }))) setPicked([]);
  };

  return (
    <div className="add-category">
      <h2 className="add-category-title">{t("classes.addStudents")}</h2>
      {outside.length === 0 ? (
        <p>{t("classes.allAdded")}</p>
      ) : (
        <>
          <div className="add-category-form-group">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("classes.search")}
            />
          </div>
          <div className="school-picker">
            {shown.length === 0 && <p style={{ padding: "12px" }}>{t("classes.noMatch")}</p>}
            {shown.map((s) => (
              <label key={s._id}>
                <input type="checkbox" checked={picked.includes(s._id)} onChange={() => toggle(s._id)} />
                <img src={s.profilePhoto?.url} alt="" />
                <span>{s.studentname}</span>
                <small className="ltr">{s.phone ?? s.email}</small>
              </label>
            ))}
          </div>
          <button className="add-category-btn" disabled={picked.length === 0} onClick={add}>
            {t("classes.addSelected", { n: picked.length })}
          </button>
        </>
      )}
    </div>
  );
}

export default function ClassPage() {
  const dispatch = useDispatch();
  const t = useT();
  const { id } = useParams();
  const { classGroup } = useSelector((state) => state.classgroup);
  const { profiles } = useSelector((state) => state.profile);
  const { studentProfs } = useSelector((state) => state.studentprofile);

  useEffect(() => {
    dispatch(fetchClass(id));
    dispatch(getAllUsersProfiles());
    dispatch(getAllStudentProfiles());
  }, [dispatch, id]);

  // the store may still hold the previously opened class
  const group = classGroup?._id === id ? classGroup : null;

  const remove = (student) =>
    confirmDelete(t("classes.removeText"), t("classes.removeTitle")).then((isOk) => {
      if (isOk) dispatch(updateClassStudents(id, { remove: [student._id] }));
    });

  return (
    <AdminTable
      pageTitle="classes.page"
      tableTitle="classes.table"
      headers={["col.count", "col.student", "col.email", "col.mobile", "col.remove"]}
      before={
        <>
          <Link href="/admin-dashboard/classes" className="school-term-select" style={{ display: "inline-flex" }}>
            <i className="bi bi-arrow-left"></i> {t("classes.back")}
          </Link>
          {group && (
            <>
              <ClassDetailsForm key={group._id} group={group} teachers={homeroomCandidates(profiles)} />
              <AddStudents group={group} students={studentProfs} />
              <ClassTimetable classId={group._id} />
              <h2 className="add-category-title" style={{ marginTop: "20px" }}>
                {t("classes.students", { name: group.name })}
              </h2>
            </>
          )}
        </>
      }
      empty={group && group.students.length === 0 ? "classes.noStudents" : null}
    >
      {group?.students.map((s, index) => (
        <tr key={s._id}>
          <td>{index + 1}</td>
          <PersonCell photo={s.profilePhoto?.url} name={s.studentname} />
          <td>{s.email}</td>
          <td className="ltr">{s.phone ?? "-"}</td>
          <td>
            <div className="school-row-buttons">
              <button className="danger" onClick={() => remove(s)}>
                {t("classes.remove")}
              </button>
            </div>
          </td>
        </tr>
      ))}
    </AdminTable>
  );
}
