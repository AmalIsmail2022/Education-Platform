"use client";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "./school.css";
import AdminTable from "./AdminTable";
import { confirmDelete } from "@/utils/swal";
import { useDates, useT } from "@/i18n";
import {
  createTerm,
  deleteTerm,
  fetchTerms,
  setCurrentTerm,
  updateTerm,
} from "@/redux/apiCalls/termApicalls";

const emptyForm = { name: "", startDate: "", endDate: "", isCurrent: false };
// <input type="date"> wants YYYY-MM-DD
const dayOf = (date) => (date ? new Date(date).toISOString().slice(0, 10) : "");

// add a term, or edit the one picked in the table
function TermForm({ editing, onDone }) {
  const dispatch = useDispatch();
  const t = useT();
  const [form, setForm] = useState(
    editing
      ? { name: editing.name, startDate: dayOf(editing.startDate), endDate: dayOf(editing.endDate) }
      : emptyForm
  );
  const set = (field) => (e) =>
    setForm({ ...form, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const formSubmitHandler = async (e) => {
    e.preventDefault();
    if (form.name.trim() === "") return toast.error(t("terms.nameRequired"));
    if (!form.startDate || !form.endDate) return toast.error(t("terms.datesRequired"));
    if (form.endDate <= form.startDate) return toast.error(t("terms.endAfterStart"));
    const saved = await dispatch(editing ? updateTerm(editing._id, form) : createTerm(form));
    if (saved) {
      setForm(emptyForm);
      onDone();
    }
  };

  return (
    <div className="add-category">
      <h2 className="add-category-title">{t(editing ? "terms.edit" : "terms.add")}</h2>
      <form onSubmit={formSubmitHandler} className="add-category-form">
        <div className="school-form-row">
          <div className="add-category-form-group">
            <label htmlFor="term-name">{t("terms.name")}</label>
            <input id="term-name" value={form.name} onChange={set("name")} placeholder={t("terms.namePh")} />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="term-start">{t("terms.start")}</label>
            <input id="term-start" type="date" value={form.startDate} onChange={set("startDate")} />
          </div>
          <div className="add-category-form-group">
            <label htmlFor="term-end">{t("terms.end")}</label>
            <input id="term-end" type="date" value={form.endDate} onChange={set("endDate")} />
          </div>
        </div>
        {!editing && (
          <label className="school-check">
            <input type="checkbox" checked={form.isCurrent} onChange={set("isCurrent")} />
            {t("terms.makeCurrent")}
          </label>
        )}
        <div className="school-actions">
          <button type="submit" className="add-category-btn">
            {t(editing ? "terms.save" : "terms.add")}
          </button>
          {editing && (
            <button type="button" className="add-category-btn school-btn-secondary" onClick={onDone}>
              {t("terms.cancel")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default function TermsPage() {
  const dispatch = useDispatch();
  const t = useT();
  const { date } = useDates();
  const { terms } = useSelector((state) => state.term);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    dispatch(fetchTerms());
  }, [dispatch]);

  const remove = (term) =>
    confirmDelete(t("admin.confirmDelete", { what: t("admin.what.term") })).then((isOk) => {
      if (isOk) dispatch(deleteTerm(term._id));
    });

  return (
    <AdminTable
      pageTitle="terms.page"
      tableTitle="terms.table"
      headers={["col.count", "col.term", "col.start", "col.end", "col.classes", "col.status", "col.actions"]}
      before={
        // the key remounts the form when a different term is picked for editing
        <TermForm key={editing?._id ?? "new"} editing={editing} onDone={() => setEditing(null)} />
      }
      empty={terms.length === 0 ? "terms.none" : null}
    >
      {terms.map((term, index) => (
        <tr key={term._id}>
          <td>{index + 1}</td>
          <td>
            <b>{term.name}</b>
          </td>
          <td>{date(term.startDate)}</td>
          <td>{date(term.endDate)}</td>
          <td>{term.classesCount}</td>
          <td>{term.isCurrent && <span className="school-badge">{t("terms.current")}</span>}</td>
          <td>
            <div className="school-row-buttons">
              {!term.isCurrent && (
                <button className="ok" onClick={() => dispatch(setCurrentTerm(term._id))}>
                  {t("terms.setCurrent")}
                </button>
              )}
              <button onClick={() => setEditing(term)}>{t("admin.edit")}</button>
              <button className="danger" onClick={() => remove(term)}>
                {t("common.delete")}
              </button>
            </div>
          </td>
        </tr>
      ))}
    </AdminTable>
  );
}
