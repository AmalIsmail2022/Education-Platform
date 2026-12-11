import { studentProfileActions } from "../slices/studentProfileSlice";
import { studentActions } from "../slices/studentSlice";
import request from "../../utils/request";
import { optionalAuthHeaders, studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

// get student profile
export function getStudentProfile(studentId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(
        `/api/v1/student/profile/${studentId}`,
        optionalAuthHeaders(studentOrAdminToken(getState()))
      );
      dispatch(studentProfileActions.setStudentProfile(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

//  upload profile photo
export function uploadStudentProfilePhoto(newPhoto) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post(
        "/api/v1/student/profile/photoupload",
        newPhoto,
        {
          headers: {
            Authorization: "Bearer " + getState().authstudent.student.token,
            "Content-Type": "multipart/form-data",
          },
        }
      );
      dispatch(studentProfileActions.setStudentProfilePhoto(data.profilePhoto));
      dispatch(studentActions.setStudentPhoto(data.profilePhoto));
      toast.success(serverText(data?.message));

      const student = JSON.parse(localStorage.getItem("studentInfo"));
      student.profilePhoto = data?.profilePhoto;
      localStorage.setItem("studentInfo", JSON.stringify(student));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

//  update studentProf
export function updateStudentProfile(studentId, studentProf) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(
        `/api/v1/student/profile/${studentId}`,
        studentProf,
        {
          headers: {
            Authorization: "Bearer " + getState().authstudent.student.token,
          },
        }
      );
      dispatch(studentProfileActions.updateStudentProfile(data));
      dispatch(studentActions.setStudentname(data.studentname));

      const student = JSON.parse(localStorage.getItem("studentInfo"));
      student.studentname = data?.studentname;
      localStorage.setItem("studentInfo", JSON.stringify(student));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
//  delete profile (account)
export function deleteStudentProfile(studentId) {
  return async (dispatch, getState) => {
    try {
      dispatch(studentProfileActions.setLoading());
      const { data } = await request.delete(
        `/api/v1/student/profile/${studentId}`,
        {
          headers: {
            Authorization: "Bearer " + getState().authstudent.student.token,
          },
        }
      );
      dispatch(studentProfileActions.setIsStudentProfileDeleted());
      toast.success(serverText(data?.message));
      setTimeout(
        () => dispatch(studentProfileActions.clearIsStudentProfileDeleted()),
        2000
      );
    } catch (error) {
      toast.error(errorText(error));
      dispatch(studentProfileActions.clearLoading());
    }
  };
}

//  delete student profile (account) by admin
export function deleteStudentProfileByAdm(studentId) {
  return async (dispatch, getState) => {
    try {
      dispatch(studentProfileActions.setLoading());
      const { data } = await request.delete(
        `/api/v1/student/profile/${studentId}`,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(studentProfileActions.setIsStudentProfileDeleted());
      toast.success(serverText(data?.message));
      setTimeout(
        () => dispatch(studentProfileActions.clearIsStudentProfileDeleted()),
        2000
      );
    } catch (error) {
      toast.error(errorText(error));
      dispatch(studentProfileActions.clearLoading());
    }
  };
}



//  get all users profile (for admin dashboard)
export function getAllStudentProfiles() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/student/profile`, {
        headers: {
          Authorization: "Bearer " + getState().auth.user.token,
        },
      });
      dispatch(studentProfileActions.setStudentProfs(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// admin: sign a student out of all their devices so they can log in from new ones
export function resetStudentDevices(studentId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(`/api/v1/student/devices/${studentId}`, {
        headers: { Authorization: "Bearer " + getState().auth.user.token },
      });
      dispatch(studentProfileActions.setStudentDevices({ id: studentId, devices: data.devices }));
      toast.success(serverText(data.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
