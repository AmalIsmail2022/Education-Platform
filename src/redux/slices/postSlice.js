import { createSlice } from "@reduxjs/toolkit";
const postSlice = createSlice({
  name: "post",
  initialState: {
    posts: [],
    // postsCount: null,
    postsCate: [],
    losding: false,
    isPostCreated: false,
    post: null,
    // students' answers to the open lecture (teacher view)
    answers: [],
    // media links + watermark of the open lecture, or { error, views } when refused
    playback: null,
    // who watched the open lecture (teacher view)
    lectureViews: null,
  },
  reducers: {
    setPosts(state, action) {
      state.posts = action.payload;
    },
    // setPostsCount(state, action) {
    //   state.postsCount = action.payload;
    // },
    setPostsCate(state, action) {
      state.postsCate = action.payload;
    },
    setLoading(state) {
      state.losding = true;
    },
    clearLoading(state) {
      state.losding = false;
    },
    setIsPostCreated(state) {
      state.isPostCreated = true;
      state.losding = false;
    },
    clearIsPostCreated(state) {
      state.isPostCreated = false;
    },
    setPost(state, action) {
      state.post = action.payload;
    },
    setAttachments(state, action) {
      if (state.post) state.post.attachments = action.payload;
    },
    setPlayback(state, action) {
      state.playback = action.payload;
    },
    setLectureViews(state, action) {
      state.lectureViews = action.payload;
    },
    updateLectureView(state, action) {
      if (!state.lectureViews) return;
      state.lectureViews.views = state.lectureViews.views.map((v) =>
        v._id === action.payload._id ? { ...v, ...action.payload, student: v.student } : v
      );
    },
    setAnswers(state, action) {
      state.answers = action.payload;
    },
    setCompleted(state, action) {
      if (state.post) state.post.completed = action.payload;
    },
    setLike(state, action) {
      state.post.likes = action.payload.likes;
    },
    deletePost(state, action) {
      state.posts = state.posts.filter((p) => p._id !== action.payload);
    },
    addCommentToPost(state, action) {
      state.post.comments.push(action.payload);
    },
    updateCommentPost(state, action) {
      state.post.comments = state.post.comments.map((comment) =>
        comment._id === action.payload._id ? action.payload : comment
      );
    },
    deleteCommentFromPost(state, action) {
      // also called from the admin comments table, where no lesson is open
      if (!state.post) return;
      state.post.comments = state.post.comments.filter((c) => c._id !== action.payload);
    },
  },
});
const postReducer = postSlice.reducer;
const postActions = postSlice.actions;
export { postActions, postReducer };
