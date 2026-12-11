import { studentActions } from "../slices/studentSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, t } from "../../i18n/core";

// login student
export function loginStudent(student) {
  return async (dispatch) => {
    try {
      const { data } = await request.post("/api/v1/student/login", student);
      dispatch(studentActions.login(data));
      localStorage.setItem("studentInfo", JSON.stringify(data));
            toast.success(t("auth.loggedIn"));

    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// logout student
export function logoutStudent() {
  return (dispatch) => {
    dispatch(studentActions.logout());
    localStorage.removeItem("studentInfo");
  };
}
// register student
export function registerStudent(student) {
  return async (dispatch) => {
    try {
      const { data } = await request.post("/api/v1/student/register", student);
      dispatch(studentActions.register(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
