import { dashboardActions } from "../slices/dashboardSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText } from "../../i18n/core";

const bearer = (token) => ({ headers: { Authorization: "Bearer " + token } });

export function fetchStudentDashboard() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/student/dashboard", bearer(getState().authstudent.student.token));
      dispatch(dashboardActions.setStudent(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
export function fetchTeacherDashboard() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/teacher/dashboard", bearer(getState().auth.user.token));
      dispatch(dashboardActions.setTeacher(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
export function fetchGradebook(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/courses/grades/${courseId}`, bearer(getState().auth.user.token));
      dispatch(dashboardActions.setGradebook(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
