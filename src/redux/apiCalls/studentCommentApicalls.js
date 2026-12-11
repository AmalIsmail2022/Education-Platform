import { postStudentActions } from "../slices/postStudentSlice";
import { studentCommentActions } from "../slices/studentCommentSlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText } from "../../i18n/core";

// create comment
export function createStudentComment(newComment) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(
        "/api/v1/studentcomments",
        newComment,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(postStudentActions.addCommentToStudentPost(data));
            console.log(data);

    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// update comment
export function updateStudentComment(commentId, comment) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(
        `/api/v1/studentcomments/${commentId}`,
        comment,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(postStudentActions.updateCommentStudentPost(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// delete comment
export function deleteStudentComment(commentId) {
  return async (dispatch, getState) => {
    try {
      await request.delete(`/api/v1/studentcomments/${commentId}`, {
        headers: {
          Authorization: "Bearer " + getState().auth.user.token,
        },
      });
      dispatch(studentCommentActions.deleteStudentComment(commentId));
      dispatch(postStudentActions.deleteCommentFromStudentPost(commentId));
    } catch (error) {
      // toast.error(errorText(error));
      toast.error(errorText(error));
    }
  };
}
// fetch all comments
export function fetchAllStudentComments() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/studentcomments`, {
        headers: {
          Authorization: "Bearer " + getState().auth.user.token,
        },
      });
      dispatch(studentCommentActions.setStudentComments(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

