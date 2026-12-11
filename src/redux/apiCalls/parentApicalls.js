import { parentActions } from "../slices/parentSlice";
import { reportActions } from "../slices/reportSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

const bearer = (token) => ({ headers: { Authorization: "Bearer " + token } });
const admin = (getState) => bearer(getState().auth.user.token);

export function loginParent(parent) {
  return async (dispatch) => {
    try {
      const { data } = await request.post("/api/v1/parent/login", parent);
      dispatch(parentActions.login(data));
      localStorage.setItem("parentInfo", JSON.stringify(data));
      toast.success(t("auth.loggedIn"));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

export function logoutParent() {
  return (dispatch) => {
    dispatch(parentActions.logout());
    localStorage.removeItem("parentInfo");
  };
}

export function fetchParentDashboard() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/parent/dashboard", bearer(getState().authparent.parent.token));
      dispatch(reportActions.setParentHome(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

/* ---------- admin: parent accounts ---------- */

export function fetchParents() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/parents", admin(getState));
      dispatch(reportActions.setParents(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// returns true when it worked
export function createParent(parent) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post("/api/v1/parents", parent, admin(getState));
      dispatch(reportActions.saveParent(data.parent));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

// returns true when it worked
export function updateParent(id, changes) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/parents/${id}`, changes, admin(getState));
      dispatch(reportActions.saveParent(data.parent));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

export function deleteParent(id) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/parents/${id}`, admin(getState));
      dispatch(reportActions.removeParent(id));
      toast.success(serverText(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
