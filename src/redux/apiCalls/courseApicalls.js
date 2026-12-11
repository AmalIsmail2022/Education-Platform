import { courseActions } from "../slices/courseSlice";
import request from "../../utils/request";
import { optionalAuthHeaders, studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

const auth = (getState) => ({
  headers: { Authorization: "Bearer " + getState().auth.user.token },
});

// catalog; filters: { category, teacher }. The token marks enrolled courses.
export function fetchCourses(filters = {}) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/courses", {
        params: filters,
        ...optionalAuthHeaders(studentOrAdminToken(getState())),
      });
      dispatch(courseActions.setCourses(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

export function fetchMyCourses() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get("/api/v1/student/courses", {
        headers: { Authorization: "Bearer " + getState().authstudent.student.token },
      });
      dispatch(courseActions.setMyCourses(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// one course with its lectures and what the viewer may do
export function fetchCourse(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(
        `/api/v1/courses/${courseId}`,
        optionalAuthHeaders(studentOrAdminToken(getState()))
      );
      dispatch(courseActions.setCourse(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// multipart (fields + optional cover); returns the new course's id, or null
export function createCourse(formData) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post("/api/v1/courses", formData, {
        headers: { ...auth(getState).headers, "Content-Type": "multipart/form-data" },
      });
      toast.success(t("courseForm.created"));
      return data.course._id;
    } catch (error) {
      toast.error(errorText(error));
      return null;
    }
  };
}

// returns true when it worked
export function updateCourse(courseId, changes) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/courses/${courseId}`, changes, auth(getState));
      toast.success(serverText(data.message));
      await dispatch(fetchCourse(courseId));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

export function updateCourseCover(courseId, formData) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/courses/cover/${courseId}`, formData, {
        headers: { ...auth(getState).headers, "Content-Type": "multipart/form-data" },
      });
      toast.success(serverText(data.message));
      await dispatch(fetchCourse(courseId));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// returns true when it worked
export function deleteCourse(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/courses/${courseId}`, auth(getState));
      dispatch(courseActions.deleteCourse(data.courseId));
      toast.success(serverText(data.message));
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    }
  };
}

// join / leave a free course, then reload it
export function toggleEnroll(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/courses/enroll/${courseId}`, {}, {
        headers: { Authorization: "Bearer " + getState().authstudent.student.token },
      });
      toast.success(serverText(data.message));
      await dispatch(fetchCourse(courseId));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
