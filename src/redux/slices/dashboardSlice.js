import { createSlice } from "@reduxjs/toolkit";

// the student and teacher dashboards, and a course's gradebook
const dashboardSlice = createSlice({
  name: "dashboard",
  initialState: { student: null, teacher: null, gradebook: null },
  reducers: {
    setStudent(state, action) {
      state.student = action.payload;
    },
    setTeacher(state, action) {
      state.teacher = action.payload;
    },
    setGradebook(state, action) {
      state.gradebook = action.payload;
    },
  },
});
export const dashboardReducer = dashboardSlice.reducer;
export const dashboardActions = dashboardSlice.actions;
