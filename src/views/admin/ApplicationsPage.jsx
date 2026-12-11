"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import "./school.css";
import "./applications.css";
import AdminTable, { AdminShell, ViewCell } from "./AdminTable";
import { confirmAction, confirmDelete } from "@/utils/swal";
import { useDates, useT } from "@/i18n";
import {
  decideApplication,
  deleteApplication,
  fetchApplication,
  fetchApplications,
  getApplicationOptions,
  updateApplication,
} from "@/redux/apiCalls/applicationApicalls";

const STATUSES = ["new", "reviewing", "accepted", "rejected"];
const fullName = (a) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(" ");

export function StatusBadge({ status }) {
  const t = useT();
  return <span className={`app-status s-${status}`}>{t(`apply.status.${status}`)}</span>;
}

/* ---------- /admin-dashboard/applications ---------- */

export default function ApplicationsPage() {
  const dispatch = useDispatch();
  const t = useT();
  const { date } = useDates();
  const { list, counts } = useSelector((state) => state.application);
  // "" = all
  const [status, setStatus] = useState("new");

  useEffect(() => {
    dispatch(fetchApplications(status || undefined));
  }, [dispatch, status]);

  const tabs = (
    <div className="app-tabs">
      {["", ...STATUSES].map((s) => (
        <button key={s || "all"} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>
          {s ? t(`apply.status.${s}`) : t("apply.all")}
          {s && <b>{counts[s] ?? 0}</b>}
        </button>
      ))}
    </div>
  );

  return (
    <AdminTable
      pageTitle="apply.page"
      tableTitle="apply.table"
      headers={["col.count", "apply.applicant", "col.mobile", "apply.wants", "apply.sentOn", "apply.statusCol", "col.open"]}
      before={tabs}
      empty={list.length === 0 ? "apply.none" : null}
    >
      {list.map((a, index) => (
        <tr key={a._id}>
          <td>{index + 1}</td>
          <td>
            <b>{fullName(a)}</b>
            <br />
            <small className="ltr">{a.email}</small>
          </td>
          <td className="ltr">{a.phone}</td>
          <td>
            {a.subjects.join("، ") || "—"}
            {a.wantedClass && (
              <>
                <br />
                <small>{a.wantedClass.name}</small>
              </>
            )}
          </td>
          <td>{date(a.createdAt)}</td>
          <td>
            <StatusBadge status={a.status} />
          </td>
          <ViewCell href={`/admin-dashboard/applications/${a._id}`} label="apply.open" />
        </tr>
      ))}
    </AdminTable>
  );
}

/* ---------- /admin-dashboard/applications/[id] ---------- */

function AcceptForm({ application, options, close }) {
  const t = useT();
  const dispatch = useDispatch();
  const [fields, setFields] = useState({
    studentname: `${application.firstName} ${application.lastName}`.slice(0, 30),
    category1: application.subjects[0] ?? "",
    category2: application.subjects[1] ?? application.subjects[0] ?? "",
    classGroup: application.wantedClass?._id ?? "",
  });
  const set = (name) => (e) => setFields((f) => ({ ...f, [name]: e.target.value }));
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (fields.studentname.trim().length < 3) return toast.error(t("apply.nameRequired"));
    if (!fields.category1 || !fields.category2) return toast.error(t("apply.subjectsRequired"));
    setSaving(true);
    const ok = await dispatch(decideApplication(application._id, "accept", { ...fields, classGroup: fields.classGroup || null }));
    setSaving(false);
    if (ok) close();
  };

  const subjectSelect = (name) => (
    <select id={`acc-${name}`} value={fields[name]} onChange={set(name)}>
      <option value="">—</option>
      {options.subjects.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );

  return (
    <form className="app-decide accept" onSubmit={submit}>
      <h3>
        <i className="bi bi-person-check"></i> {t("apply.acceptTitle")}
      </h3>
      <p>{t("apply.acceptText")}</p>
      <div className="school-form-row">
        <div className="add-category-form-group">
          <label htmlFor="acc-name">{t("apply.studentname")}</label>
          <input id="acc-name" value={fields.studentname} onChange={set("studentname")} maxLength={30} />
        </div>
        <div className="add-category-form-group">
          <label htmlFor="acc-classGroup">{t("report.class")}</label>
          <select id="acc-classGroup" value={fields.classGroup} onChange={set("classGroup")}>
            <option value="">{t("courseForm.noClass")}</option>
            {options.classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="school-form-row">
        <div className="add-category-form-group">
          <label htmlFor="acc-category1">{t("contact.subject1")}</label>
          {subjectSelect("category1")}
        </div>
        <div className="add-category-form-group">
          <label htmlFor="acc-category2">{t("contact.subject2")}</label>
          {subjectSelect("category2")}
        </div>
      </div>
      <div className="app-actions">
        <button type="submit" className="app-btn green" disabled={saving}>
          {t("apply.acceptBtn")}
        </button>
        <button type="button" className="app-btn" onClick={close}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}

function RejectForm({ application, close }) {
  const t = useT();
  const dispatch = useDispatch();
  const [reason, setReason] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3) return toast.error(t("apply.reasonRequired"));
    const ok = await confirmAction(t("apply.rejectConfirm"), t("apply.rejectBtn"));
    if (ok && (await dispatch(decideApplication(application._id, "reject", { reason: reason.trim() })))) close();
  };
  return (
    <form className="app-decide reject" onSubmit={submit}>
      <h3>
        <i className="bi bi-person-x"></i> {t("apply.rejectTitle")}
      </h3>
      <label htmlFor="rej-reason">{t("apply.reason")}</label>
      <textarea id="rej-reason" rows="3" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
      <div className="app-actions">
        <button type="submit" className="app-btn red">
          {t("apply.rejectBtn")}
        </button>
        <button type="button" className="app-btn" onClick={close}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}

export function ApplicationPage() {
  const t = useT();
  const { date, ago } = useDates();
  const dispatch = useDispatch();
  const router = useRouter();
  const { id } = useParams();
  const a = useSelector((state) => state.application.current);
  const [notes, setNotes] = useState(null);
  const [deciding, setDeciding] = useState(null); // "accept" | "reject"
  const [options, setOptions] = useState({ subjects: [], classes: [] });

  useEffect(() => {
    dispatch(fetchApplication(id));
    getApplicationOptions().then(setOptions);
  }, [dispatch, id]);

  if (a?._id !== id) return <AdminShell pageTitle="apply.page" />;
  if (a.notFound) {
    return (
      <AdminShell pageTitle="apply.page">
        <p style={{ padding: 20 }}>{t("apply.notFound")}</p>
      </AdminShell>
    );
  }
  const open = a.status === "new" || a.status === "reviewing";
  const remove = () =>
    confirmDelete(t("admin.confirmDelete", { what: t("apply.what") })).then(async (ok) => {
      if (ok && (await dispatch(deleteApplication(a._id)))) router.push("/admin-dashboard/applications");
    });

  const rows = [
    ["contact.mobile", <span className="ltr" key="p">{a.phone}</span>],
    ["contact.email", <span className="ltr" key="e">{a.email}</span>],
    ["contact.city", a.city || "—"],
    ["contact.address", a.address || "—"],
    ["apply.subjects", a.subjects.join("، ") || "—"],
    ["contact.class", a.wantedClass?.name ?? t("contact.anyClass")],
  ];

  return (
    <AdminShell pageTitle="apply.page">
      <Link href="/admin-dashboard/applications" className="app-back">
        <i className="bi bi-arrow-left"></i> {t("apply.table")}
      </Link>
      <div className="app-card">
        <div className="app-head">
          <div>
            <h2>{fullName(a)}</h2>
            <small>
              {t("apply.sentOn")}: {date(a.createdAt)} ({ago(a.createdAt)})
            </small>
          </div>
          <StatusBadge status={a.status} />
        </div>
        <dl className="app-details">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {a.message && (
          <div className="app-message">
            <b>{t("contact.questions")}</b>
            <p>{a.message}</p>
          </div>
        )}

        {a.status === "accepted" && (
          <p className="app-result green">
            {t("apply.acceptedBy", { who: a.decidedBy?.username ?? "", date: date(a.decidedAt) })}{" "}
            {a.student ? (
              <Link href={`/studentprofile/${a.student._id}`}>{a.student.studentname}</Link>
            ) : (
              t("apply.studentDeleted")
            )}
          </p>
        )}
        {a.status === "rejected" && (
          <p className="app-result red">
            {t("apply.rejectedBy", { who: a.decidedBy?.username ?? "", date: date(a.decidedAt) })}
            <br />
            {a.rejectReason}
          </p>
        )}

        <div className="app-notes">
          <label htmlFor="app-notes">{t("apply.notes")}</label>
          <textarea
            id="app-notes"
            rows="3"
            maxLength={2000}
            value={notes ?? a.adminNotes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t("apply.notesPh")}
          />
          <button
            className="app-btn"
            disabled={notes === null || notes === a.adminNotes}
            onClick={async () => {
              if (await dispatch(updateApplication(a._id, { adminNotes: notes }))) setNotes(null);
            }}
          >
            {t("apply.saveNotes")}
          </button>
        </div>

        {open && !deciding && (
          <div className="app-actions">
            <button className="app-btn green" onClick={() => setDeciding("accept")}>
              <i className="bi bi-person-check"></i> {t("apply.acceptBtn")}
            </button>
            <button className="app-btn red" onClick={() => setDeciding("reject")}>
              <i className="bi bi-person-x"></i> {t("apply.rejectBtn")}
            </button>
            <button
              className="app-btn"
              onClick={() => dispatch(updateApplication(a._id, { status: a.status === "new" ? "reviewing" : "new" }))}
            >
              {t(a.status === "new" ? "apply.markReviewing" : "apply.markNew")}
            </button>
          </div>
        )}
        {open && deciding === "accept" && <AcceptForm application={a} options={options} close={() => setDeciding(null)} />}
        {open && deciding === "reject" && <RejectForm application={a} close={() => setDeciding(null)} />}

        <button className="app-delete" onClick={remove}>
          <i className="bi bi-trash"></i> {t("apply.delete")}
        </button>
      </div>
    </AdminShell>
  );
}
