import { postActions } from "../slices/postSlice";
import { commentActions } from "../slices/commentSlice";
import request from "../../utils/request";
import { studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText } from "../../i18n/core";

// create comment
export function createComment(newComment) {
  return async (dispatch, getState) => {
    try {
        const { data } = await request.post("/api/v1/comments", newComment, {
          headers: {
            Authorization:
              "Bearer " + getState().authstudent.student.token 
           
          },
        });
      dispatch(postActions.addCommentToPost(data));
      console.log(data);
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// update comment
export function updateComment(commentId, comment) {
  return async (dispatch, getState) => {
    try {
        const { data } = await request.put(
          `/api/v1/comments/${commentId}`,
          comment,
          {
            headers: {
              Authorization: "Bearer " + getState().authstudent.student.token,
            },
          }
        );
      dispatch(postActions.updateCommentPost(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// delete comment
export function deleteComment(commentId) {
  return async (dispatch, getState) => {
    
    try {
        await request.delete(`/api/v1/comments/${commentId}`, {
       
          headers: {
            Authorization: "Bearer " + studentOrAdminToken(getState()),
          },
        });
      dispatch(commentActions.deleteComment(commentId));
      dispatch(postActions.deleteCommentFromPost(commentId));
    } catch (error) {
      // toast.error(errorText(error));
      toast.error(errorText(error));

    }
  };
}
// fetch all comments
export function fetchAllComments() {
  return async (dispatch, getState) => {

    try {
       const {data} = await request.get(
          `/api/v1/comments`,
          {
            headers: {
              Authorization: "Bearer " + getState().auth.user.token,
            },
          }
        );
      dispatch(commentActions.setComments(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
