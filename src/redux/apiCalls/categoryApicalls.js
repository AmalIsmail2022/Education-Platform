import { categoryActions } from "../slices/categorySlice";
import request from "../../utils/request";
import { toast } from "react-toastify";
import { errorText, serverText, t } from "../../i18n/core";

// fetch all categories
export function fetchCategories() {
  return async (dispatch) => {
    try {
      const { data } = await request.get("/api/v1/categories");
      dispatch(categoryActions.setCategories(data));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}

// create new category 
export function createCategory(newCategory) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.post("/api/v1/categories", newCategory, {
        headers: {
          Authorization: "Bearer " + getState().auth.user.token,
        },
      });
      dispatch(categoryActions.addCategory(data));
      toast.success(t("admin.subjectCreated"));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
// delete category 
export function deleteCategory(categoryId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.delete(
        `/api/v1/categories/${categoryId}`,
        {
          headers: {
            Authorization: "Bearer " + getState().auth.user.token,
          },
        }
      );
      dispatch(categoryActions.deleteCategory(data.categoryId));
      toast.success(serverText(data?.message));
    } catch (error) {
      toast.error(errorText(error));
    }
  };
}
