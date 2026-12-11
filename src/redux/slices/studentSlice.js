import { createSlice } from "@reduxjs/toolkit";
const studentSlice = createSlice({
  name: "authstudent",
  initialState: {
    student: null,
    // false until the saved login has been read from localStorage
    ready: false,
    registerMessage: null,
  },
  reducers: {
    hydrate(state, action) {
      state.student = action.payload;
      state.ready = true;
    },
    login(state, action) {
      state.student = action.payload;
      state.registerMessage = null;
    },
    logout(state) {
      state.student = null;
    },
    register(state, action) {
      state.registerMessage = action.payload;
    },
    setStudentPhoto(state, action) {
      state.student.profilePhoto = action.payload;
    },
    setStudentname(state, action) {
      state.student.studentname = action.payload;
    },
  },
});
const studentReducer = studentSlice.reducer;
const studentActions = studentSlice.actions;
export { studentActions, studentReducer };
