"use client";
import { whatsappLink } from "@/utils/whatsapp";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import "@/components/courses/courses.css";
import "@/views/schedule/schedule.css";
import "./report.css";
import { useDates, useT } from "@/i18n";
import { fetchReportCard, saveReportComment } from "@/redux/apiCalls/reportApicalls";
import Loader from "@/components/loader/Loader";
import { PageTop } from "@/components/ui-page/UiPage";

const show = (n) => (n === null || n === undefined ? "—" : `${n}%`);

// "A · Excellent"
export function GradeBadge({ grade }) {
  const t = useT();
  if (!grade) return <span className="grade-missing">—</span>;
  return (
    <span className={`report-grade g-${grade.letter}`}>
      <b>{grade.letter}</b> {t(`report.scale.${grade.word}`)}
    </span>
  );
}

// a note on the card; teachers who may write it get an edit button (not printed)
function Note({ comment, canEdit, onSave, emptyText }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const ok = await onSave(text.trim());
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <div className="report-note-edit no-print">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows="3" maxLength={1000} autoFocus />
        <div>
          <button className="courses-button" onClick={save} disabled={saving}>
            {t("report.saveNote")}
          </button>
          <button className="courses-button secondary" onClick={() => setEditing(false)}>
            {t("common.cancel")}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="report-note">
      {comment?.text ? <p>{comment.text}</p> : <p className="grade-missing">{emptyText}</p>}
      {comment?.author && <small>— {comment.author}</small>}
      {canEdit && (
        <button
          className="report-note-btn no-print"
          onClick={() => {
            setText(comment?.text ?? "");
            setEditing(true);
          }}
        >
          <i className="bi bi-pencil"></i> {t(comment?.text ? "report.editNote" : "report.writeNote")}
        </button>
      )}
    </div>
  );
}

/* ---------- /report-card/[id] ---------- */

export default function ReportCard() {
  const t = useT();
  const { date } = useDates();
  const dispatch = useDispatch();
  const { id } = useParams();
  const card = useSelector((state) => state.report.card);
  const { student } = useSelector((state) => state.authstudent);
  const { parent } = useSelector((state) => state.authparent);
  const [termId, setTermId] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchReportCard(id, termId || undefined));
  }, [dispatch, id, termId]);

  const back = parent ? { href: "/parent", label: t("parent.menu") } : student ? { href: "/dashboard", label: t("dash.menu") } : null;

  if (card?.error && card.studentId === id) {
    return (
      <section className="ui-page report-page">
        <PageTop eyebrow={t("report.title")} icon="bi-file-earmark-text" title={t("report.title")} back={back} />
        <div className="ui-body">
          <p className="ui-empty ui-empty-box">
            <i className="bi bi-shield-lock"></i> {t(card.error === 403 ? "report.refused" : "report.notFound")}
          </p>
        </div>
      </section>
    );
  }
  if (card?.student?._id !== id || (termId && card.term._id !== termId)) {
    return (
      <section className="ui-page report-page">
        <PageTop eyebrow={t("report.title")} icon="bi-file-earmark-text" title={t("report.title")} back={back} />
        <div className="ui-body">
          <Loader label={t("common.loading")} />
        </div>
      </section>
    );
  }

  const save = (course) => (text) => dispatch(saveReportComment(id, { term: card.term._id, course, text }));

  return (
    <section className="ui-page report-page">
      <PageTop
        eyebrow={t("report.title")}
        icon="bi-file-earmark-text"
        title={card.student.studentname}
        text={`${card.term.name} · ${t("report.class")}: ${card.className ?? "—"}`}
        back={back}
      >
        <label className="report-term">
          <i className="bi bi-calendar3"></i>
          <select value={card.term._id} onChange={(e) => setTermId(e.target.value)} aria-label={t("classes.term")}>
            {card.terms.map((term) => (
              <option key={term._id} value={term._id}>
                {term.name}
                {term.isCurrent ? ` (${t("terms.current")})` : ""}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="ui-btn ui-btn-primary" onClick={() => window.print()}>
          <i className="bi bi-printer"></i> {t("cert.print")}
        </button>
        {card.parents?.map((p) => (
          <a
            key={p._id}
            className="ui-btn ui-btn-soft"
            target="_blank"
            rel="noopener noreferrer"
            href={whatsappLink(
              p.phone,
              t("report.whatsappText", {
                parent: p.parentname,
                student: card.student.studentname,
                term: card.term.name,
                average: card.summary.average ?? "—",
                grade: card.summary.grade ? `${card.summary.grade.letter} ${t(`report.scale.${card.summary.grade.word}`)}` : "—",
                attendance: card.summary.attendance ?? "—",
                absent: card.summary.absent ?? 0,
                link: `${window.location.origin}/report-card/${id}`,
              })
            )}
          >
            <i className="bi bi-whatsapp"></i> {t("report.sendWhatsapp", { name: p.parentname })}
          </a>
        ))}
      </PageTop>

      <div className="ui-body report-body ui-in">
        <article className="report-card">
          <div className="report-head">
            <div>
              <p className="report-brand">{t("cert.academy")}</p>
              <h1>{t("report.title")}</h1>
              <p>{card.term.name}</p>
            </div>
            <div className="report-student">
              <img src={card.student.profilePhoto?.url} alt="" />
              <div>
                <b>{card.student.studentname}</b>
                <span>
                  {t("report.class")}: {card.className ?? "—"}
                </span>
                <span className="ltr">
                  {date(card.term.startDate)} – {date(card.term.endDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="report-summary">
            <div>
              <span>{t("report.average")}</span>
              <b className="ltr">{show(card.summary.average)}</b>
              <GradeBadge grade={card.summary.grade} />
            </div>
            <div>
              <span>{t("report.attendance")}</span>
              <b className="ltr">{show(card.summary.attendance)}</b>
              <small>{t("dash.absences", { n: card.summary.absent })}</small>
            </div>
            <div>
              <span>{t("report.subjects")}</span>
              <b>{card.courses.length}</b>
            </div>
          </div>

          {card.courses.length === 0 ? (
            <p className="report-empty">{t("report.noCourses")}</p>
          ) : (
            <div className="table-scroll">
              <table className="attendance-table report-table">
                <thead>
                  <tr>
                    <th>{t("col.course")}</th>
                    <th>{t("report.homework")}</th>
                    <th>{t("report.quizzes")}</th>
                    <th>{t("report.final")}</th>
                    <th>{t("report.grade")}</th>
                    <th>{t("report.attendance")}</th>
                    <th className="report-note-col">{t("report.teacherNote")}</th>
                  </tr>
                </thead>
                <tbody>
                  {card.courses.map((r) => (
                    <tr key={r.course._id}>
                      <td>
                        <b>{r.course.title}</b>
                        <br />
                        <small>{r.course.teacher?.username}</small>
                        <br />
                        <small className="report-weights">
                          {t("report.weights", { hw: r.weights.assignments, q: r.weights.quizzes })}
                        </small>
                      </td>
                      <td>
                        <b className="ltr">{show(r.assignments.percent)}</b>
                        {r.assignments.missed > 0 && <small className="report-missed">{t("report.missed", { n: r.assignments.missed })}</small>}
                      </td>
                      <td>
                        <b className="ltr">{show(r.quizzes.percent)}</b>
                        {r.quizzes.missed > 0 && <small className="report-missed">{t("report.missed", { n: r.quizzes.missed })}</small>}
                      </td>
                      <td>
                        <b className="ltr">{show(r.final)}</b>
                      </td>
                      <td>
                        <GradeBadge grade={r.grade} />
                      </td>
                      <td>
                        <span className="ltr">{show(r.attendance.percent)}</span>
                        {r.attendance.total > 0 && <small> · {t("dash.absences", { n: r.attendance.absent })}</small>}
                      </td>
                      <td className="report-note-col">
                        <Note
                          comment={r.comment}
                          canEdit={card.canComment.courses.includes(r.course._id)}
                          onSave={save(r.course._id)}
                          emptyText="—"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="report-general">
            <h2>{t("report.generalNote")}</h2>
            <Note comment={card.generalComment} canEdit={card.canComment.general} onSave={save(null)} emptyText={t("report.noNote")} />
          </div>

          <div className="report-foot">
            <p>{t("report.scaleLine")}</p>
            <p>{t("report.howLine")}</p>
            <p>
              {t("report.printed")}: {date(new Date())}
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
