import { termActions } from "../slices/termSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

const auth = (getState) => ({
  headers: { Authorization: "Bearer " + getState().auth.user.token },
});

// fetch all terms (teachers and admin)
export function fetchTerms() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/terms", auth(getState));
      dispatch(termActions.setTerms(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// create, update, make current and delete answer with the new list of terms;
// each returns true when it worked (the form uses it to clear itself)
function termChange(method, url, body) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request({ method, url, data: body, ...auth(getState) });
      dispatch(termActions.setTerms(data.terms));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

export const createTerm = (term) => termChange("post", "/api/v1/terms", term);
export const updateTerm = (termId, term) => termChange("put", `/api/v1/terms/${termId}`, term);
export const setCurrentTerm = (termId) => termChange("put", `/api/v1/terms/current/${termId}`, {});
export const deleteTerm = (termId) => termChange("delete", `/api/v1/terms/${termId}`);
