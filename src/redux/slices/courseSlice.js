import { createSlice } from "@reduxjs/toolkit";

const courseSlice = createSlice({
  name: "course",
  initialState: {
    // catalog (or a teacher's courses)
    courses: [],
    // a student's courses (enrolled or through his class)
    myCourses: [],
    // the course open on its page
    course: null,
  },
  reducers: {
    setCourses(state, action) {
      state.courses = action.payload;
    },
    setMyCourses(state, action) {
      state.myCourses = action.payload;
    },
    setCourse(state, action) {
      state.course = action.payload;
    },
    deleteCourse(state, action) {
      state.courses = state.courses.filter((c) => c._id !== action.payload);
    },
  },
});
const courseReducer = courseSlice.reducer;
const courseActions = courseSlice.actions;
export { courseActions, courseReducer };
