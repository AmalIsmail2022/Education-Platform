import { createSlice } from "@reduxjs/toolkit";
const postStudentSlice = createSlice({
  name: "poststudent",
  initialState: {
    studentposts: [],
    studentPostsCate: [],
    studentPostLosding: false,
    isStudentPostCreated: false,
    studentpost: null,
  },
  reducers: {
    setStudentPosts(state, action) {
      state.studentposts = action.payload;
    },
    setStudentPostsCate(state, action) {
      state.studentPostsCate = action.payload;
    },
    setStudentPostLoading(state) {
      state.studentPostLosding = true;
    },
    clearStPostLoading(state) {
      state.studentPostLosding = false;
    },
    setIsStPostCreated(state) {
      state.isStudentPostCreated = true;
      state.studentPostLosding = false;
    },
    clearIsStPostCreated(state) {
      state.isStudentPostCreated = false;
    },
    setStudentPost(state, action) {
      state.studentpost = action.payload;
    },
    setLike(state, action) {
      state.studentpost.likes = action.payload.likes;
    },
    deleteStudentPost(state, action) {
      state.studentposts = state.studentposts.filter(
        (p) => p._id !== action.payload
      );
    },
    addCommentToStudentPost(state, action) {
      state.studentpost.comments.push(action.payload);
    },
    updateCommentStudentPost(state, action) {
      state.studentpost.comments = state.studentpost.comments.map((comment) =>
        comment._id === action.payload._id ? action.payload : comment
      );
    },
    deleteCommentFromStudentPost(state, action) {
      // also called from the admin comments table, where no answer is open
      if (!state.studentpost) return;
      state.studentpost.comments = state.studentpost.comments.filter(
        (c) => c._id !== action.payload
      );
    },
  },
});
const postStudentReducer = postStudentSlice.reducer;
const postStudentActions = postStudentSlice.actions;
export { postStudentActions, postStudentReducer };
