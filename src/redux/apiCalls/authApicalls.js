import { authActions } from "../slices/authSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

// login user
export function loginUser(user) {
  return async (dispatch) => {
    try {
      const { data } = await request.post("/api/v1/auth/login", user);
      dispatch(authActions.login(data));
      localStorage.setItem("userInfo", JSON.stringify(data));
      toast.success(t("auth.loggedIn"));

    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// logout user
export function logoutUser() {
  return  (dispatch) => {
      dispatch(authActions.logout());
      localStorage.removeItem("userInfo");

  };
}
// forgot password (teacher or student): returns true when the request went through
export function forgotPassword(email, kind) {
  return async () => {
    try {
      const { data } = await request.post("/api/v1/auth/forgot-password", { email, kind });
      toast.success(serverText(data?.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
// reset password with the emailed token: returns true when the password changed
export function resetPassword(token, kind, password) {
  return async () => {
    try {
      const { data } = await request.post("/api/v1/auth/reset-password", { token, kind, password });
      toast.success(serverText(data?.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
// register user
export function registerUser(user) {
  return async (dispatch) => {
    try {
      const { data } = await request.post("/api/v1/auth/register", user);
      dispatch(authActions.register(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}