import { createSlice } from "@reduxjs/toolkit";

// the logged-in parent (like authstudent for students)
const parentSlice = createSlice({
  name: "authparent",
  initialState: {
    parent: null,
    // false until the saved login has been read from localStorage
    ready: false,
  },
  reducers: {
    hydrate(state, action) {
      state.parent = action.payload;
      state.ready = true;
    },
    login(state, action) {
      state.parent = action.payload;
    },
    logout(state) {
      state.parent = null;
    },
  },
});
export const parentReducer = parentSlice.reducer;
export const parentActions = parentSlice.actions;
