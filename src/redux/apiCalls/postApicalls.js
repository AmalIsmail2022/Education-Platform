import { postActions } from "../slices/postSlice";
import request from "../../utils/request";
import { optionalAuthHeaders, studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

const auth = (getState) => ({
  headers: { Authorization: "Bearer " + getState().auth.user.token },
});

// fetch lectures based on page number (no files in lists)
export function fetchPosts(pageNumber) {
  return async (dispatch) => {
    try {
      const { data } = await request.get(`/api/v1/posts?pageNumber=${pageNumber}`);
      dispatch(postActions.setPosts(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// get all lectures (admin table)
export function getAllPosts() {
  return async (dispatch) => {
    try {
      const { data } = await request.get(`/api/v1/posts`);
      dispatch(postActions.setPosts(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// add a lecture to a course (multipart)
export function createPost(newPost) {
  return async (dispatch, getState) => {
    try {
      dispatch(postActions.setLoading());
      await request.post(`/api/v1/posts`, newPost, {
        headers: { ...auth(getState).headers, "Content-Type": "multipart/form-data" },
      });
      dispatch(postActions.setIsPostCreated());
      setTimeout(() => dispatch(postActions.clearIsPostCreated()), 2000);
      toast.success(t("create.lessonCreated"));
    } catch (error) {
      toast.error(errorText(error));
      dispatch(postActions.clearLoading());
    }
  };
}
// one lecture; the viewer's token decides whether its files come back
export function fetchSinglePost(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(
        `/api/v1/posts/${postId}`,
        optionalAuthHeaders(studentOrAdminToken(getState()))
      );
      dispatch(postActions.setPost(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// toggle like post
export function toggleLikePost(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/posts/like/${postId}`, {}, {
        headers: { Authorization: "Bearer " + getState().authstudent.student.token },
      });
      dispatch(postActions.setLike(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// replace the lecture's video / audio / PDF; returns true when it worked
export function updatePostImage(newImage, postId) {
  return async (dispatch, getState) => {
    try {
      await request.put(`/api/v1/posts/upload-image/${postId}`, newImage, {
        headers: { ...auth(getState).headers, "Content-Type": "multipart/form-data" },
      });
      toast.success(t("details.videoUploaded"));
      await dispatch(fetchSinglePost(postId));
      dispatch(playLecture(postId));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
// change the lecture's details, parts or homework, then reload it
export function updatePost(changes, postId) {
  return async (dispatch, getState) => {
    try {
      await request.put(`/api/v1/posts/${postId}`, changes, auth(getState));
      toast.success(t("lecture.updated"));
      await dispatch(fetchSinglePost(postId));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// delete a lecture; returns its course id (or null)
export function deletePost(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/posts/${postId}`, auth(getState));
      dispatch(postActions.deletePost(data.postId));
      toast.success(serverText(data?.message));
      return data.courseId;
    } catch (error) {
      toast.error(errorText(error));
      return null;
    }
  };
}
// add a file to the lecture (multipart: file, title, downloadable); returns true when it worked
export function addAttachment(postId, formData) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/posts/attachments/${postId}`, formData, {
        headers: { ...auth(getState).headers, "Content-Type": "multipart/form-data" },
      });
      dispatch(postActions.setAttachments(data.attachments));
      dispatch(playLecture(postId));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}
export function removeAttachment(postId, attachmentId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/posts/attachments/${postId}`, {
        params: { attachment: attachmentId },
        ...auth(getState),
      });
      dispatch(postActions.setAttachments(data.attachments));
      toast.success(serverText(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// students' answers to a lecture (teacher, assistants, admin)
export function fetchLessonAnswers(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/posts/answers/${postId}`, auth(getState));
      dispatch(postActions.setAnswers(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// open the lecture's files: counts a view for students and returns short-lived
// media links + the watermark; a refusal (views used up...) is kept to show it
export function playLecture(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(
        `/api/v1/posts/play/${postId}`,
        {},
        optionalAuthHeaders(studentOrAdminToken(getState()))
      );
      dispatch(postActions.setPlayback({ ...data, postId }));
    } catch (error) {
      const { message, views } = error.response?.data ?? {};
      dispatch(postActions.setPlayback({ postId, error: serverText(message || error.message), views }));
    }
  };
}
// who watched the lecture (teacher, assistants, admin)
export function fetchLectureViews(postId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/posts/views/${postId}`, auth(getState));
      dispatch(postActions.setLectureViews(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
export function setExtraViews(postId, studentId, extra) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/posts/views/${postId}`, { student: studentId, extra }, auth(getState));
      dispatch(postActions.updateLectureView(data.view));
      toast.success(serverText(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// a student marks the open lecture completed (the player does it when the video ends)
export function completeLecture(postId, done = true, { quiet = false } = {}) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(`/api/v1/posts/complete/${postId}`, { done }, {
        headers: { Authorization: "Bearer " + getState().authstudent.student.token },
      });
      dispatch(postActions.setCompleted(data.done));
      if (!quiet) toast.success(serverText(data.message));
    } catch (error) {
      if (!quiet) toast.error(errorText(error));
    }
  };
}
