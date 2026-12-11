import { quizActions } from "../slices/quizSlice";
import request from "../../utils/request";
import { optionalAuthHeaders, studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

const asUser = (getState) => ({ headers: { Authorization: "Bearer " + getState().auth.user.token } });
const asStudent = (getState) => ({ headers: { Authorization: "Bearer " + getState().authstudent.student.token } });
const asAnyone = (getState) => optionalAuthHeaders(studentOrAdminToken(getState()));

// the question number travels next to the message ("choose exactly one right answer")
const quizError = (error) => {
  const n = error.response?.data?.question;
  return errorText(error) + (n ? ` (${t("quiz.questionN", { n })})` : "");
};

export function fetchCourseQuizzes(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/courses/quizzes/${courseId}`, asAnyone(getState));
      dispatch(quizActions.setCourseQuizzes({ ...data, courseId }));
    } catch {
      dispatch(quizActions.setCourseQuizzes({ courseId, quizzes: [], canEdit: false, hidden: true }));
    }
  };
}
export function fetchQuiz(quizId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/quizzes/${quizId}`, asAnyone(getState));
      dispatch(quizActions.setQuiz(data));
    } catch (error) {
      dispatch(quizActions.setQuiz({ error: errorText(error), quizId }));
    }
  };
}
// returns the saved quiz or null
export function saveQuiz(quizId, body) {
  return async (dispatch, getState) => {
    try {
      const { data } = quizId
        ? await request.put(`/api/v1/quizzes/${quizId}`, body, asUser(getState))
        : await request.post(`/api/v1/quizzes`, body, asUser(getState));
      toast.success(serverText(data.message));
      return data.quiz;
    } catch (error) {
      toast.error(quizError(error));
      return null;
    }
  };
}
export function setPublished(quizId, published) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/quizzes/${quizId}`, { published }, asUser(getState));
      toast.success(serverText(data.message));
      await dispatch(fetchQuiz(quizId));
    } catch (error) {
      toast.error(quizError(error));
    }
  };
}
// returns the course id or null
export function deleteQuiz(quizId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/quizzes/${quizId}`, asUser(getState));
      toast.success(serverText(data.message));
      return data.courseId;
    } catch (error) {
      toast.error(errorText(error));
      return null;
    }
  };
}
export function fetchQuizResults(quizId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/quizzes/results/${quizId}`, asUser(getState));
      dispatch(quizActions.setResults(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
export function startQuiz(quizId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/quizzes/start/${quizId}`, {}, asStudent(getState));
      dispatch(quizActions.setResult(null));
      dispatch(quizActions.setAttempt({ ...data, quizId, receivedAt: Date.now() }));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// autosave (quiet)
export function saveAnswers(attemptId, answers) {
  return async (dispatch, getState) => {
    try {
      await request.put(`/api/v1/quizzes/attempts/${attemptId}`, { answers }, asStudent(getState));
    } catch {
      // the next save or the submit will carry the answers
    }
  };
}
export function submitAttempt(attemptId, answers, quizId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/quizzes/submit/${attemptId}`, { answers }, asStudent(getState));
      toast.success(serverText(data.message));
      dispatch(quizActions.setAttempt(null));
      dispatch(quizActions.setResult(data.result));
      await dispatch(fetchQuiz(quizId));
    } catch (error) {
      toast.error(errorText(error));
      // already submitted (another tab, or the time ran out): show the quiz again
      dispatch(quizActions.setAttempt(null));
      await dispatch(fetchQuiz(quizId));
    }
  };
}
export function fetchAttempt(attemptId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/quizzes/attempts/${attemptId}`, asAnyone(getState));
      dispatch(quizActions.setResult({ ...data.result, quiz: data.quiz }));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// certificates
export function getCertificate(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/courses/certificate/${courseId}`, {}, asStudent(getState));
      return data.certificate;
    } catch (error) {
      toast.error(errorText(error));
      return null;
    }
  };
}
export function fetchCertificate(number) {
  return async (dispatch) => {
    try {
      const { data } = await request.get(`/api/v1/certificates/${encodeURIComponent(number)}`);
      dispatch(quizActions.setCertificate(data.certificate));
    } catch {
      dispatch(quizActions.setCertificate({ notFound: true, number }));
    }
  };
}
