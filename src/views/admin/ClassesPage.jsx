"use client";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "./school.css";
import AdminTable, { DeleteCell, ViewCell } from "./AdminTable";
import { confirmDelete } from "@/utils/swal";
import { useT } from "@/i18n";
import { fetchTerms } from "@/redux/apiCalls/termApicalls";
import { createClass, deleteClass, fetchClasses } from "@/redux/apiCalls/classApicalls";
import { getAllUsersProfiles } from "@/redux/apiCalls/profileApicalls";

// approved teachers (and the admin) can be homeroom teachers; assistants can't
export function homeroomCandidates(profiles) {
  return profiles.filter((p) => p.isAdmin || (p.isApproved && p.role !== "assistant"));
}

export function TeacherSelect({ id, value, onChange, teachers }) {
  const t = useT();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t("classes.noTeacher")}</option>
      {teachers.map((teacher) => (
        <option key={teacher._id} value={teacher._id}>
          {teacher.username}
        </option>
      ))}
    </select>
  );
}

function AddClassForm({ termId, teachers }) {
  const dispatch = useDispatch();
  const t = useT();
  const [name, setName] = useState("");
  const [teacher, setTeacher] = useState("");

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (name.trim() === "") return toast.error(t("classes.nameRequired"));
    const created = await dispatch(createClass({ name, term: termId, homeroomTeacher: teacher || null }));
    if (created) {
      setName("");
      setTeacher("");
    }
  };

  return (
    <div className="add-category">
      <h2 className="add-category-title">{t("classes.add")}</h2>
      <form onSubmit={formSubmitHandler} className="add-category-form">
        <div className="school-form-row">
          <div className="add-category-form-group">
            <label htmlFor="class-name">{t("classes.name")}</label>
            <input
              id="class-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("classes.namePh")}
            />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="class-teacher">{t("classes.homeroom")}</label>
            <TeacherSelect id="class-teacher" value={teacher} onChange={setTeacher} teachers={teachers} />
          </div>
        </div>
        <button type="submit" className="add-category-btn">
          {t("classes.add")}
        </button>
      </form>
    </div>
  );
}

export default function ClassesPage() {
  const dispatch = useDispatch();
  const t = useT();
  const { terms } = useSelector((state) => state.term);
  const { term, classes } = useSelector((state) => state.classgroup);
  const { profiles } = useSelector((state) => state.profile);
  // "" = the current term (what the API returns without ?term=)
  const [termId, setTermId] = useState("");

  useEffect(() => {
    dispatch(fetchTerms());
    dispatch(getAllUsersProfiles());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchClasses(termId || undefined));
  }, [dispatch, termId]);

  const remove = (group) =>
    confirmDelete(t("admin.confirmDelete", { what: t("admin.what.class") })).then((isOk) => {
      if (isOk) dispatch(deleteClass(group._id));
    });

  const termPicker = (
    <div className="school-term-select">
      <label htmlFor="term-pick">{t("classes.term")}</label>
      <select id="term-pick" value={termId || term?._id || ""} onChange={(e) => setTermId(e.target.value)}>
        {terms.map((item) => (
          <option key={item._id} value={item._id}>
            {item.name}
            {item.isCurrent ? ` (${t("terms.current")})` : ""}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <AdminTable
      pageTitle="classes.page"
      tableTitle="classes.table"
      headers={["col.count", "col.class", "col.homeroom", "col.students", "col.open", "col.delete"]}
      before={
        term ? (
          <>
            {termPicker}
            <AddClassForm termId={term._id} teachers={homeroomCandidates(profiles)} />
          </>
        ) : (
          <p style={{ padding: "20px", fontSize: "18px" }}>{t("classes.noTerm")}</p>
        )
      }
      empty={term && classes.length === 0 ? "classes.none" : null}
    >
      {classes.map((group, index) => (
        <tr key={group._id}>
          <td>{index + 1}</td>
          <td>
            <b>{group.name}</b>
          </td>
          <td>{group.homeroomTeacher?.username ?? "-"}</td>
          <td>{group.studentsCount}</td>
          <ViewCell href={`/admin-dashboard/classes/${group._id}`} label="classes.open" />
          <DeleteCell label="common.delete" onClick={() => remove(group)} />
        </tr>
      ))}
    </AdminTable>
  );
}
