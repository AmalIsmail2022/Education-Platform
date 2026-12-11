import { reportActions } from "../slices/reportSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

// whoever is logged in: teacher/admin, student or parent
const anyToken = (state) => state.auth.user?.token ?? state.authstudent.student?.token ?? state.authparent.parent?.token;
const bearer = (token) => ({ headers: { Authorization: "Bearer " + token } });

// a student's report card (no termId = the current term)
export function fetchReportCard(studentId, termId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/reportcards/${studentId}`, {
        params: termId ? { term: termId } : {},
        ...bearer(anyToken(getState())),
      });
      dispatch(reportActions.setCard(data));
    } catch (error) {
      dispatch(reportActions.setCard({ error: error.response?.status ?? 500, studentId }));
      toast.error(errorText(error));
    }
  };
}

// { term, course (null = the general note), text }; returns true when saved
export function saveReportComment(studentId, body) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/reportcards/comments/${studentId}`, body, bearer(getState().auth.user.token));
      if (getState().report.card?.student?._id === studentId) {
        dispatch(reportActions.setCardComment({ course: body.course, comment: data.comment }));
      }
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
