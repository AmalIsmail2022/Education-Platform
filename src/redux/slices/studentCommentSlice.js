import { createSlice } from "@reduxjs/toolkit";
const studentCommentSlice = createSlice({
  name: "studentcomment",
  initialState: {
    studentcomments: [],
  },
  reducers: {
    setStudentComments(state, action) {
      state.studentcomments = action.payload;
    },
    deleteStudentComment(state, action) {
      state.studentcomments = state.studentcomments.filter(
        (c) => c._id !== action.payload
      );
    },
  },
});
const studentCommentReducer = studentCommentSlice.reducer;
const studentCommentActions = studentCommentSlice.actions;
export { studentCommentActions, studentCommentReducer };
