import { applicationActions } from "../slices/applicationSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

const admin = (getState) => ({ headers: { Authorization: "Bearer " + getState().auth.user.token } });

/* ---------- public form ---------- */

// subjects + classes of the current term for the form's lists (no Redux: one page uses it)
export async function getApplicationOptions() {
  try {
    const { data } = await request.get("/api/v1/applications/options");
    return data;
  } catch {
    return { subjects: [], classes: [], term: null };
  }
}

// returns true when the application was sent
export async function sendApplication(application) {
  try {
    const { data } = await request.post("/api/v1/applications", application);
    toast.success(serverText(data.message));
    return true;
  } catch (error) {
    toast.error(errorText(error));
    return false;
  }
}

/* ---------- admin ---------- */

export function fetchApplications(status) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/applications", { params: status ? { status } : {}, ...admin(getState) });
      dispatch(applicationActions.setList(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

export function fetchApplication(id) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/applications/${id}`, admin(getState));
      dispatch(applicationActions.setCurrent(data));
    } catch (error) {
      dispatch(applicationActions.setCurrent({ _id: id, notFound: true }));
      toast.error(errorText(error));
    }
  };
}

// { adminNotes } or { status: "reviewing" | "new" }; returns true when saved
export function updateApplication(id, changes) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/applications/${id}`, changes, admin(getState));
      dispatch(applicationActions.setCurrent(data.application));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

// action: "accept" ({ studentname, category1, category2, classGroup }) or "reject" ({ reason })
export function decideApplication(id, action, body) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/applications/${action}/${id}`, body, admin(getState));
      dispatch(applicationActions.setCurrent(data.application));
      toast.success(serverText(data.message));
      if (data.emailed === false) toast.warn(serverText("the email could not be sent"));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

export function deleteApplication(id) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/applications/${id}`, admin(getState));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
