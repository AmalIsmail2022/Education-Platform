import { classActions } from "../slices/classSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

const auth = (getState) => ({
  headers: { Authorization: "Bearer " + getState().auth.user.token },
});

// classes of a term (no termId = the current term)
export function fetchClasses(termId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/classes", {
        params: termId ? { term: termId } : {},
        ...auth(getState),
      });
      dispatch(classActions.setClasses(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// create a class, then reload its term's list; returns true when it worked
export function createClass(newClass) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post("/api/v1/classes", newClass, auth(getState));
      toast.success(serverText(data.message));
      await dispatch(fetchClasses(newClass.term));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

// one class with its students
export function fetchClass(classId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/classes/${classId}`, auth(getState));
      dispatch(classActions.setClass(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// rename or change the homeroom teacher
export function updateClass(classId, changes) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/classes/${classId}`, changes, auth(getState));
      dispatch(classActions.setClass(data.class));
      toast.success(serverText(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// { add: [studentIds] } or { remove: [studentIds] }; returns true when it worked
export function updateClassStudents(classId, change) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/classes/students/${classId}`, change, auth(getState));
      dispatch(classActions.setClass(data.class));
      toast.success(serverText(data.message));
      if (data.movedFrom) toast.info(t("classes.moved", { n: data.movedFrom }));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

export function deleteClass(classId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/classes/${classId}`, auth(getState));
      dispatch(classActions.deleteClass(data.classId));
      toast.success(serverText(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
