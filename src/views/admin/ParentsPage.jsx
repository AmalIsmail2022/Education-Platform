"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "./school.css";
import "@/views/report/report.css";
import AdminTable, { DeleteCell } from "./AdminTable";
import { confirmDelete } from "@/utils/swal";
import { useT } from "@/i18n";
import { createParent, deleteParent, fetchParents, updateParent } from "@/redux/apiCalls/parentApicalls";
import { getAllStudentProfiles } from "@/redux/apiCalls/studentProfileApicalls";

const empty = { parentname: "", email: "", phone: "", password: "", child: "" };

function AddParentForm({ students }) {
  const dispatch = useDispatch();
  const t = useT();
  const [form, setForm] = useState(empty);
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.parentname.trim().length < 3) return toast.error(t("parent.nameRequired"));
    if (!form.email.trim()) return toast.error(t("auth.emailRequired"));
    if (form.password.trim().length < 8) return toast.error(t("parent.passwordShort"));
    const { child, ...rest } = form;
    const ok = await dispatch(createParent({ ...rest, children: child ? [child] : [] }));
    if (ok) setForm(empty);
  };

  return (
    <div className="add-category">
      <h2 className="add-category-title">{t("parent.add")}</h2>
      <form onSubmit={submit} className="add-category-form">
        <div className="school-form-row">
          <div className="add-category-form-group">
            <label htmlFor="p-name">{t("parent.name")}</label>
            <input id="p-name" value={form.parentname} onChange={set("parentname")} />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="p-email">{t("common.email")}</label>
            <input id="p-email" type="email" className="ltr" value={form.email} onChange={set("email")} />
          </div>
        </div>
        <div className="school-form-row">
          <div className="add-category-form-group">
            <label htmlFor="p-phone">{t("col.mobile")}</label>
            <input id="p-phone" className="ltr" value={form.phone} onChange={set("phone")} placeholder="01012345678" />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="p-password">{t("common.password")}</label>
            <input id="p-password" className="ltr" value={form.password} onChange={set("password")} autoComplete="new-password" />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="p-child">{t("parent.firstChild")}</label>
            <select id="p-child" value={form.child} onChange={set("child")}>
              <option value="">—</option>
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.studentname}
                </option>
              ))}
            </select>
          </div>
        </div>
        <small>{t("parent.passwordHint")}</small>
        <button type="submit" className="add-category-btn">
          {t("parent.add")}
        </button>
      </form>
    </div>
  );
}

// the children of one parent: remove (×) or add from the student list
function ChildrenCell({ parent, students }) {
  const dispatch = useDispatch();
  const t = useT();
  const ids = parent.children.map((c) => c._id);
  const save = (children) => dispatch(updateParent(parent._id, { children }));
  return (
    <td>
      <div className="parent-children">
        {parent.children.map((c) => (
          <span key={c._id} className="parent-chip">
            <Link href={`/report-card/${c._id}`}>{c.studentname}</Link>
            <button title={t("parent.unlink")} onClick={() => save(ids.filter((id) => id !== c._id))}>
              <i className="bi bi-x-lg"></i>
            </button>
          </span>
        ))}
        <select value="" onChange={(e) => e.target.value && save([...ids, e.target.value])} aria-label={t("parent.link")}>
          <option value="">+ {t("parent.link")}</option>
          {students
            .filter((s) => !ids.includes(s._id))
            .map((s) => (
              <option key={s._id} value={s._id}>
                {s.studentname}
              </option>
            ))}
        </select>
      </div>
    </td>
  );
}

/* ---------- /admin-dashboard/parents ---------- */

export default function ParentsPage() {
  const dispatch = useDispatch();
  const t = useT();
  const { parents } = useSelector((state) => state.report);
  const { studentProfs } = useSelector((state) => state.studentprofile);
  const students = studentProfs ?? [];

  useEffect(() => {
    dispatch(fetchParents());
    dispatch(getAllStudentProfiles());
  }, [dispatch]);

  const remove = (parent) =>
    confirmDelete(t("admin.confirmDelete", { what: t("parent.what") })).then((isOk) => {
      if (isOk) dispatch(deleteParent(parent._id));
    });

  return (
    <AdminTable
      pageTitle="parent.page"
      tableTitle="parent.table"
      headers={["col.count", "parent.name", "col.email", "col.mobile", "parent.children", "col.delete"]}
      before={<AddParentForm students={students} />}
      empty={parents.length === 0 ? "parent.none" : null}
    >
      {parents.map((p, index) => (
        <tr key={p._id}>
          <td>{index + 1}</td>
          <td>
            <b>{p.parentname}</b>
          </td>
          <td className="ltr">{p.email}</td>
          <td className="ltr">{p.phone || "-"}</td>
          <ChildrenCell parent={p} students={students} />
          <DeleteCell label="common.delete" onClick={() => remove(p)} />
        </tr>
      ))}
    </AdminTable>
  );
}
