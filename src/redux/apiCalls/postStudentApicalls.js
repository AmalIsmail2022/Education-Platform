import { postStudentActions } from "../slices/postStudentSlice";
import request from "../../utils/request";
import { optionalAuthHeaders, studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

// create post
export function createStudentPost(newPost) {
  return async (dispatch, getState) => {
    try {
      dispatch(postStudentActions.setStudentPostLoading());
      await request.post(`/api/v1/poststudent`, newPost, {
        headers: {
          Authorization: "Bearer " + getState().authstudent.student.token,
          "Content-Type": "multipart/form-data",
        },
      });
      dispatch(postStudentActions.setIsStPostCreated());
      setTimeout(
        () => dispatch(postStudentActions.clearIsStPostCreated()),
        2000
      );
      toast.success(t("create.answerCreated"));

    } catch (error) {
      toast.error(errorText(error));
      dispatch(postStudentActions.clearStPostLoading());
    }
  };
}

// fetch single post
export function fetchStudentSinglePost(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(
        `/api/v1/poststudent/${postId}`,
        optionalAuthHeaders(studentOrAdminToken(getState()))
      );
      await dispatch(postStudentActions.setStudentPost(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// toggle like post
export function toggleLikePost(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(
        `/api/v1/poststudent/like/${postId}`,
        {},
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(postStudentActions.setLike(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// update post file
export function updatestudentPostFile(newFile, postId) {
  return async (dispatch, getState) => {
    try {
      await request.put(`/api/v1/poststudent/upload-file/${postId}`, newFile, {
        headers: {
          Authorization: "Bearer " + getState().authstudent.student.token,
          "Content-Type": "multipart/form-data",
        },
      });
      toast.success(t("details.fileUploaded"));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// update post
export function updateStudentPost(newPost, postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(
        `/api/v1/poststudent/${postId}`,
        newPost,
        {
          headers: {
            Authorization: "Bearer " + getState().authstudent.student.token,
          },
        }
      );
      dispatch(postStudentActions.setStudentPost(data));
      toast.success(t("details.answerUpdated"));

    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// delete post
export function deleteStudentPost(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/poststudent/${postId}`, {
        headers: {
          Authorization: "Bearer " + studentOrAdminToken(getState()),
        },
      });
      dispatch(postStudentActions.deleteStudentPost(data.postId));
      toast.success(serverText(data?.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// get all posts
// all answers (admin dashboard; the API is admin-only)
export function getAllStudentPosts() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/poststudent`, {
        headers: { Authorization: "Bearer " + getState().auth.user?.token },
      });
      dispatch(postStudentActions.setStudentPosts(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// delete post only by admin
// export function deleteStudentPostByAdmin(postId) {
//   return async (dispatch, getState) => {
//     try {
//       const { data } = await request.delete(
//         `/api/v1/poststudent/onlyadmin/${postId}`,
//         {
//           headers: {
//             Authorization: "Bearer " + getState().auth.user.token,
//           },
//         }
//       );
//       dispatch(postStudentActions.deleteStudentPost(data.postId));
//       toast.success(serverText(data?.message));
//     } catch (error) {
//       toast.error(errorText(error));
//     }
//   };
// }
// the course's teacher grades an answer ({ score, feedback }; score null takes it back)
export function gradeAnswer(answerId, score, feedback) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/poststudent/grade/${answerId}`, { score, feedback }, {
        headers: { Authorization: "Bearer " + getState().auth.user.token },
      });
      toast.success(serverText(data.message));
      await dispatch(fetchStudentSinglePost(answerId));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
