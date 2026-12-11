"use client";
import { Fragment, useCallback, useEffect, useState } from "react";
import Loader from "@/components/loader/Loader";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { AdminShell } from "./AdminTable";
import { fetchTerms } from "@/redux/apiCalls/termApicalls";
import {
  downloadCsv,
  getActivity,
  getAtRisk,
  getOverview,
  getSuspicious,
  resetDevices,
  setSuspended,
} from "@/redux/apiCalls/adminReportApicalls";
import swal, { confirmAction } from "@/utils/swal";
import { useDates, useT } from "@/i18n";
import "@/views/dashboard/dashboard.css";
import "./reports.css";

const TABS = ["overview", "atrisk", "suspicious", "exports"];

// data for the current `key` (term, days, ...); null while that request runs
function useLoad(load, key) {
  const [state, setState] = useState({ key: null, data: null });
  useEffect(() => {
    let live = true;
    load().then((data) => live && setState({ key, data }));
    return () => {
      live = false;
    };
  }, [load, key]);
  return state.key === key ? state.data : null;
}
const egp = (n) => (n ?? 0).toLocaleString("en-US");

/* ---------- small CSS charts ---------- */

// one horizontal bar per row: value / max, with an optional mark (e.g. 75%)
function Bars({ rows, max, unit = "", mark, tone }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value ?? 0));
  return (
    <div className="rep-bars">
      {rows.map((r) => (
        <div key={r.label} className="rep-bar-row">
          <span className="rep-bar-label" title={r.label}>
            {r.label}
          </span>
          <span className="rep-bar-track">
            {mark !== undefined && <span className="rep-bar-mark" style={{ insetInlineStart: `${(mark / top) * 100}%` }}></span>}
            {r.value !== null && r.value !== undefined && (
              <span className={`rep-bar-fill ${tone ? tone(r.value) : ""}`} style={{ width: `${Math.min(100, (r.value / top) * 100)}%` }}></span>
            )}
          </span>
          <b className="rep-bar-value ltr">{r.value === null || r.value === undefined ? "—" : `${egp(r.value)}${unit}`}</b>
        </div>
      ))}
    </div>
  );
}

function Box({ title, icon, children, action }) {
  return (
    <div className="rep-box">
      <div className="rep-box-head">
        <h3>
          <i className={`bi ${icon}`}></i> {title}
        </h3>
        {action}
      </div>
      {children}
    </div>
  );
}

function CsvButton({ type, term, label }) {
  const t = useT();
  const token = useSelector((state) => state.auth.user?.token);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="rep-btn"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await downloadCsv(token, type, term);
        setBusy(false);
      }}
    >
      <i className="bi bi-filetype-csv"></i> {label ?? t("reports.csv")}
    </button>
  );
}

/* ---------- overview ---------- */

function Overview({ term }) {
  const t = useT();
  const token = useSelector((state) => state.auth.user?.token);
  const load = useCallback(() => getOverview(token, term), [token, term]);
  const data = useLoad(load, `${term}`);

  if (!data) return <Loader label={t("common.loading")} />;
  const { counts, classes, courses, sales, codes, fees } = data;
  const codeParts = [
    ["redeemed", codes.redeemed, "rep-green"],
    ["unused", codes.unused, "rep-blue"],
    ["expired", codes.expired, "rep-gray"],
    ["cancelled", codes.cancelled, "rep-red"],
  ];
  return (
    <>
      <div className="dash-stats">
        {[
          ["bi-mortarboard", counts.students, "reports.students"],
          ["bi-person-plus", counts.newStudents, "reports.newStudents"],
          ["bi-person-video3", counts.teachers, "reports.teachers"],
          ["bi-people", counts.parents, "reports.parents"],
          ["bi-collection-play", counts.courses, "reports.courses"],
        ].map(([icon, n, label]) => (
          <div key={label} className="dash-stat">
            <i className={`bi ${icon}`}></i>
            <b className="ltr">{n}</b>
            <span>{t(label)}</span>
          </div>
        ))}
      </div>

      <div className="rep-grid">
        <Box title={t("reports.attendanceByClass")} icon="bi-calendar-check">
          {classes.length === 0 ? (
            <p className="rep-empty">{t("reports.noClasses")}</p>
          ) : (
            <Bars
              rows={classes.map((c) => ({ label: `${c.name} (${c.students})`, value: c.attendance }))}
              max={100}
              unit="%"
              mark={75}
              tone={(v) => (v < 75 ? "rep-red" : "rep-green")}
            />
          )}
          <p className="rep-note">{t("reports.attendanceNote")}</p>
        </Box>

        <Box title={t("reports.feesByClass")} icon="bi-receipt">
          {fees.length === 0 ? (
            <p className="rep-empty">{t("reports.noClasses")}</p>
          ) : (
            fees.map((f) => (
              <div key={f._id} className="rep-fee">
                <div className="rep-fee-head">
                  <b>{f.name}</b>
                  <span className="ltr">
                    {egp(f.collected)} / {egp(f.due)} {t("reports.egp")}
                  </span>
                </div>
                <span className="rep-bar-track">
                  <span className="rep-bar-fill rep-green" style={{ width: `${f.due ? (f.collected / f.due) * 100 : 0}%` }}></span>
                </span>
                {f.overdue > 0 && <span className="rep-late">{t("reports.overdue", { n: egp(f.overdue) })}</span>}
              </div>
            ))
          )}
        </Box>

        <Box title={t("reports.salesByMonth")} icon="bi-graph-up">
          <Bars rows={sales.byMonth.map((m) => ({ label: m.month, value: m.total }))} unit={` ${t("reports.egp")}`} />
          <p className="rep-note">
            {t("reports.salesTotal", { n: sales.count, total: egp(sales.total) })} · {t("reports.topUps", { n: egp(sales.walletTopUps) })}
            {sales.pendingPayments > 0 && (
              <>
                {" · "}
                <Link href="/admin-dashboard/payments">{t("reports.pendingPayments", { n: sales.pendingPayments })}</Link>
              </>
            )}
          </p>
        </Box>

        <Box title={t("reports.codes")} icon="bi-upc-scan">
          {codes.total === 0 ? (
            <p className="rep-empty">{t("reports.noCodes")}</p>
          ) : (
            <>
              <span className="rep-stack">
                {codeParts.map(([key, n, tone]) =>
                  n ? <span key={key} className={tone} style={{ width: `${(n / codes.total) * 100}%` }} title={`${t(`reports.code.${key}`)}: ${n}`}></span> : null
                )}
              </span>
              <ul className="rep-legend">
                {codeParts.map(([key, n, tone]) => (
                  <li key={key}>
                    <span className={`rep-dot ${tone}`}></span> {t(`reports.code.${key}`)}: <b className="ltr">{n}</b>
                  </li>
                ))}
              </ul>
              <p className="rep-note">
                {t("reports.codeValues", { redeemed: egp(codes.redeemedValue), unused: egp(codes.unusedValue) })}
              </p>
            </>
          )}
        </Box>
      </div>

      <Box title={t("reports.byCourse")} icon="bi-collection-play">
        <div className="rep-table-wrap">
          <table className="rep-table">
            <thead>
              <tr>
                <th>{t("reports.course")}</th>
                <th>{t("reports.teacher")}</th>
                <th>{t("reports.students")}</th>
                <th>{t("reports.lectures")}</th>
                <th>{t("reports.homeworkAvg")}</th>
                <th>{t("reports.quizAvg")}</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c._id}>
                  <td>
                    <Link href={`/courses/${c._id}`}>{c.title}</Link>
                  </td>
                  <td>{c.teacher}</td>
                  <td className="ltr">{c.students}</td>
                  <td className="ltr">{c.lectures}</td>
                  <td className={`ltr ${c.homeworkAverage !== null && c.homeworkAverage < 50 ? "rep-text-red" : ""}`}>
                    {c.homeworkAverage === null ? "—" : `${c.homeworkAverage}%`}
                  </td>
                  <td className={`ltr ${c.quizAverage !== null && c.quizAverage < 50 ? "rep-text-red" : ""}`}>{c.quizAverage === null ? "—" : `${c.quizAverage}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Box>
    </>
  );
}

/* ---------- at-risk ---------- */

function AtRisk({ term }) {
  const t = useT();
  const token = useSelector((state) => state.auth.user?.token);
  const load = useCallback(() => getAtRisk(token, term), [token, term]);
  const data = useLoad(load, `${term}`);

  if (!data) return <Loader label={t("common.loading")} />;
  const reason = (r) =>
    r.type === "attendance"
      ? t("reports.risk.attendance", { course: r.course, n: r.value })
      : r.type === "average"
        ? t("reports.risk.average", { n: r.value })
        : t("reports.risk.missed", { n: r.value });
  return (
    <Box
      title={t("reports.atRiskTitle", { n: data.students.length })}
      icon="bi-exclamation-triangle"
      action={<CsvButton type="atrisk" term={term} />}
    >
      <p className="rep-note">{t("reports.atRiskNote")}</p>
      {data.students.length === 0 ? (
        <p className="rep-empty">{t("reports.atRiskNone")}</p>
      ) : (
        <div className="rep-table-wrap">
          <table className="rep-table">
            <thead>
              <tr>
                <th>{t("reports.student")}</th>
                <th>{t("reports.class")}</th>
                <th>{t("reports.average")}</th>
                <th>{t("reports.attendance")}</th>
                <th>{t("reports.why")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((r) => (
                <tr key={r.student._id}>
                  <td>
                    <b>{r.student.studentname}</b>
                    <div className="rep-sub ltr">{r.student.phone}</div>
                  </td>
                  <td>{r.className || "—"}</td>
                  <td className="ltr">{r.average === null ? "—" : `${r.average}%`}</td>
                  <td className="ltr">{r.attendance === null ? "—" : `${r.attendance}%`}</td>
                  <td>
                    {r.reasons.map((x, i) => (
                      <span key={i} className="rep-chip">
                        {reason(x)}
                      </span>
                    ))}
                  </td>
                  <td className="rep-actions">
                    <Link href={`/report-card/${r.student._id}`} className="rep-btn rep-btn-light">
                      {t("report.open")}
                    </Link>
                    <Link href={`/messages?to=student:${r.student._id}`} className="rep-btn rep-btn-light">
                      <i className="bi bi-chat-dots"></i>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Box>
  );
}

/* ---------- suspicious activity ---------- */

function ActivityLog({ studentId }) {
  const t = useT();
  const { date, ago } = useDates();
  const token = useSelector((state) => state.auth.user?.token);
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    getActivity(token, studentId).then((d) => live && setData(d));
    return () => {
      live = false;
    };
  }, [token, studentId]);
  if (!data) return <Loader label={t("common.loading")} />;
  return (
    <div className="rep-activity">
      <p className="rep-note">
        {t("reports.devicesNow")}: {(data.student.devices ?? []).map((d) => d.label).join("، ") || "—"}
      </p>
      <table className="rep-table rep-table-small">
        <thead>
          <tr>
            <th>{t("reports.when")}</th>
            <th>{t("reports.event")}</th>
            <th>IP</th>
            <th>{t("reports.device")}</th>
          </tr>
        </thead>
        <tbody>
          {data.events.map((e) => (
            <tr key={e._id}>
              <td title={date(e.createdAt)}>{ago(e.createdAt)}</td>
              <td>
                {t(`reports.ev.${e.event}`)}
                {e.lesson?.title ? ` · ${e.lesson.title}` : ""}
                {e.by?.username ? ` · ${e.by.username}` : ""}
              </td>
              <td className="ltr">{e.ip || "—"}</td>
              <td>
                {e.label || "—"} <span className="rep-sub ltr">{e.deviceId ? e.deviceId.slice(0, 8) : ""}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Suspicious() {
  const t = useT();
  const { ago } = useDates();
  const token = useSelector((state) => state.auth.user?.token);
  const [days, setDays] = useState(7);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(null);
  const fetchIt = useCallback(() => getSuspicious(token, days), [token, days]);
  const data = useLoad(fetchIt, `${days}:${version}`);
  const load = () => setVersion((v) => v + 1);

  const suspend = async (s) => {
    const reason = await swal({
      title: t("reports.suspendTitle", { name: s.studentname }),
      text: t("reports.suspendText"),
      content: { element: "input", attributes: { placeholder: t("reports.reasonPh") } },
      buttons: [t("common.cancel"), t("reports.suspend")],
      dangerMode: true,
    });
    if (reason === null || reason === undefined || reason === false) return;
    if (String(reason).trim().length < 3) return toast.error(t("reports.reasonRequired"));
    if ((await setSuspended(token, s._id, { suspended: true, reason: String(reason).trim() })) !== undefined) load();
  };
  const lift = async (s) => {
    if (!(await confirmAction(t("reports.liftText", { name: s.studentname }), t("reports.lift")))) return;
    if ((await setSuspended(token, s._id, { suspended: false })) !== undefined) load();
  };
  const reset = async (s) => {
    if (!(await confirmAction(t("protect.resetConfirm", { name: s.studentname }), t("protect.reset")))) return;
    if (await resetDevices(token, s._id)) load();
  };

  const flagText = (f) => t(`reports.flag.${f.type}`, { n: f.value, max: data.thresholds.maxDevices });
  return (
    <>
      <Box
        title={t("reports.suspiciousTitle")}
        icon="bi-shield-exclamation"
        action={
          <select className="rep-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[1, 7, 30, 90].map((d) => (
              <option key={d} value={d}>
                {t("reports.lastDays", { n: d })}
              </option>
            ))}
          </select>
        }
      >
        {!data ? (
          <Loader label={t("common.loading")} />
        ) : (
          <>
            <p className="rep-note">
              {t("reports.suspiciousNote", { ips: data.thresholds.ipsPerDay, resets: data.thresholds.deviceResets, minutes: data.thresholds.twoPlacesMinutes })}
            </p>
            {data.students.length === 0 ? (
              <p className="rep-empty">{t("reports.suspiciousNone")}</p>
            ) : (
              <div className="rep-table-wrap">
                <table className="rep-table">
                  <thead>
                    <tr>
                      <th>{t("reports.student")}</th>
                      <th>{t("reports.why")}</th>
                      <th>{t("reports.devices")}</th>
                      <th>IPs</th>
                      <th>{t("reports.lastSeen")}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.students.map((r) => (
                      <Fragment key={r.student._id}>
                        <tr className={r.suspended ? "rep-row-off" : ""}>
                          <td>
                            <b>{r.student.studentname}</b>
                            <div className="rep-sub ltr">{r.student.phone}</div>
                            {r.suspended && <span className="rep-chip rep-chip-red">{t("reports.suspendedTag")}</span>}
                          </td>
                          <td>
                            {r.flags.map((f) => (
                              <span key={f.type} className="rep-chip">
                                {flagText(f)}
                              </span>
                            ))}
                          </td>
                          <td className="ltr">
                            {r.devices}/{data.thresholds.maxDevices}
                          </td>
                          <td className="ltr">{r.ips}</td>
                          <td>{r.lastSeen ? ago(r.lastSeen) : "—"}</td>
                          <td className="rep-actions">
                            <button type="button" className="rep-btn rep-btn-light" onClick={() => setOpen(open === r.student._id ? null : r.student._id)}>
                              {t("reports.activity")}
                            </button>
                            {r.devices > 0 && (
                              <button type="button" className="rep-btn rep-btn-light" onClick={() => reset(r.student)}>
                                {t("protect.reset")}
                              </button>
                            )}
                            {r.suspended ? (
                              <button type="button" className="rep-btn" onClick={() => lift(r.student)}>
                                {t("reports.lift")}
                              </button>
                            ) : (
                              <button type="button" className="rep-btn rep-btn-red" onClick={() => suspend(r.student)}>
                                {t("reports.suspend")}
                              </button>
                            )}
                          </td>
                        </tr>
                        {open === r.student._id && (
                          <tr>
                            <td colSpan={6}>
                              <ActivityLog studentId={r.student._id} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Box>

      {data?.suspended?.length > 0 && (
        <Box title={t("reports.suspendedList", { n: data.suspended.length })} icon="bi-person-slash">
          <div className="rep-table-wrap">
            <table className="rep-table">
              <tbody>
                {data.suspended.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <b>{s.studentname}</b>
                      <div className="rep-sub">{s.email}</div>
                    </td>
                    <td>{s.suspended.reason}</td>
                    <td>{ago(s.suspended.at)}</td>
                    <td className="rep-actions">
                      <button type="button" className="rep-btn" onClick={() => lift(s)}>
                        {t("reports.lift")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
      )}
    </>
  );
}

/* ---------- exports ---------- */

function Exports({ term }) {
  const t = useT();
  return (
    <Box title={t("reports.exportsTitle")} icon="bi-download">
      <p className="rep-note">{t("reports.exportsNote")}</p>
      <div className="rep-exports">
        {["students", "attendance", "grades", "atrisk", "payments", "receipts", "codes"].map((type) => (
          <div key={type} className="rep-export">
            <b>{t(`reports.export.${type}`)}</b>
            <span className="rep-sub">{t(`reports.exportHint.${type}`)}</span>
            <CsvButton type={type} term={term} label={t("reports.download")} />
          </div>
        ))}
      </div>
    </Box>
  );
}

export default function ReportsPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();
  const { terms } = useSelector((state) => state.term);
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "overview";
  const [term, setTerm] = useState("");

  useEffect(() => {
    dispatch(fetchTerms());
  }, [dispatch]);
  const current = terms.find((x) => x.isCurrent);
  const termId = term || current?._id || "";

  return (
    <AdminShell pageTitle="reports.title">
      <div className="rep-top">
        <div className="rep-tabs" role="tablist">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`rep-tab ${tab === key ? "rep-tab-on" : ""}`}
              onClick={() => router.replace(`/admin-dashboard/reports?tab=${key}`)}
            >
              {t(`reports.tab.${key}`)}
            </button>
          ))}
        </div>
        {tab !== "suspicious" && terms.length > 0 && (
          <select className="rep-select" value={termId} onChange={(e) => setTerm(e.target.value)}>
            {terms.map((x) => (
              <option key={x._id} value={x._id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {tab === "overview" && <Overview term={termId} />}
      {tab === "atrisk" && <AtRisk term={termId} />}
      {tab === "suspicious" && <Suspicious />}
      {tab === "exports" && <Exports term={termId} />}
    </AdminShell>
  );
}
