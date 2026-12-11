import { profileActions } from "../slices/profileSlice";
import {authActions} from "../slices/authSlice"
import request from "../../utils/request";
import { optionalAuthHeaders } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

// get user profile
export function getUserProfile(userId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(
        `/api/v1/users/profile/${userId}`,
        optionalAuthHeaders(getState().auth.user?.token)
      );
      dispatch(profileActions.setProfile(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

//  upload profile photo
export function uploadProfilePhoto(newPhoto) {
  return async (dispatch, getState) => {
    try {

      const { data } = await request.post(
        '/api/v1/users/profile/photoupload',
        newPhoto,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
            "Content-Type" : "multipart/form-data"
          },
        }
      );
      dispatch(profileActions.setProfilePhoto(data.profilePhoto));
      dispatch(authActions.setUserPhoto(data.profilePhoto));
      toast.success(serverText(data?.message));
      
      const user = JSON.parse(localStorage.getItem("userInfo"));
      user.profilePhoto = data?.profilePhoto;
      localStorage.setItem("userInfo", JSON.stringify(user));

    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

//  update profile 
export function updateProfile(userId, profile) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(
        `/api/v1/users/profile/${userId}`,
        profile,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(profileActions.updateProfile(data));
      dispatch(authActions.setUsername(data.username));

      const user = JSON.parse(localStorage.getItem("userInfo"));
      user.username = data?.username;
      localStorage.setItem("userInfo", JSON.stringify(user));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
//  delete profile (account)
export function deleteProfile(userId) {
  return async (dispatch, getState) => {

    try {
      dispatch(profileActions.setLoading());
      const { data } = await request.delete(
        `/api/v1/users/profile/${userId}`,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(profileActions.setIsProfileDeleted());
      toast.success(serverText(data?.message));
setTimeout(() => dispatch(profileActions.clearIsProfileDeleted()), 2000);
    } catch (error) {
      toast.error(errorText(error));
      dispatch(profileActions.clearLoading())
    }
  };
}

//  get all users profile (for admin dashboard)
export function getAllUsersProfiles() {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(
        `/api/v1/users/profile`,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(profileActions.setProfiles(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
//  approve a teacher or take the approval back (admin dashboard)
export function toggleTeacherApproval(userId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/users/approve/${userId}`, {}, {
        headers: {
          Authorization: "Bearer " + getState().auth.user.token,
        },
      });
      dispatch(profileActions.replaceInProfiles(data.user));
      toast.success(serverText(data?.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

//  make a user a teacher or an assistant of a teacher (admin dashboard)
export function setUserRole(userId, role) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.put(`/api/v1/users/role/${userId}`, role, {
        headers: {
          Authorization: "Bearer " + getState().auth.user.token,
        },
      });
      dispatch(profileActions.replaceInProfiles(data.user));
      toast.success(serverText(data?.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
