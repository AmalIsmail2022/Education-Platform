import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

// Phase 13 admin reports. One page uses these, so they return data instead of
// filling Redux state.
const bearer = (token) => ({ headers: { Authorization: "Bearer " + token } });

async function get(path, token, params = {}) {
  try {
    const { data } = await request.get(path, { params, ...bearer(token) });
    return data;
  } catch (error) {
    toast.error(errorText(error));
    return null;
  }
}

export const getOverview = (token, term) => get("/api/v1/reports/overview", token, term ? { term } : {});
export const getAtRisk = (token, term) => get("/api/v1/reports/at-risk", token, term ? { term } : {});
export const getSuspicious = (token, days) => get("/api/v1/reports/suspicious", token, { days });
export const getActivity = (token, studentId) => get(`/api/v1/reports/activity/${studentId}`, token);

// the CSV comes back as a file; saved through a temporary link (the token can't go in a URL)
export async function downloadCsv(token, type, term) {
  try {
    const res = await request.get("/api/v1/reports/export", { params: { type, ...(term ? { term } : {}) }, responseType: "blob", ...bearer(token) });
    const name = /filename="([^"]+)"/.exec(res.headers["content-disposition"] ?? "")?.[1] ?? `${type}.csv`;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch (error) {
    // the error body is a Blob too
    let message = error.message;
    try {
      message = JSON.parse(await error.response.data.text()).message;
    } catch {}
    toast.error(serverText(message));
    return false;
  }
}

// { suspended: true, reason } or { suspended: false }; returns the new state or undefined
export async function setSuspended(token, studentId, body) {
  try {
    const { data } = await request.put(`/api/v1/student/suspend/${studentId}`, body, bearer(token));
    toast.success(serverText(data.message));
    return data.suspended;
  } catch (error) {
    toast.error(errorText(error));
    return undefined;
  }
}

export async function resetDevices(token, studentId) {
  try {
    const { data } = await request.delete(`/api/v1/student/devices/${studentId}`, bearer(token));
    toast.success(serverText(data.message));
    return true;
  } catch (error) {
    toast.error(errorText(error));
    return false;
  }
}
