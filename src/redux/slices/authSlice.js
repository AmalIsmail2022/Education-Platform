import { createSlice } from "@reduxjs/toolkit";
const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: null,
    // false until the saved login has been read from localStorage
    ready: false,
    registerMessage: null,
  },
  reducers: {
    hydrate(state, action) {
      state.user = action.payload;
      state.ready = true;
    },
    login(state, action) {
      state.user = action.payload;
      state.registerMessage = null;
    },
    logout(state) {
      state.user = null;
    },
    register(state, action) {
      state.registerMessage = action.payload;
    },
    setUserPhoto(state, action) {
      state.user.profilePhoto = action.payload;
    },
    setUsername(state, action) {
      state.user.username = action.payload;
    },
  },
});
const authReducer = authSlice.reducer;
const authActions = authSlice.actions;
export {authActions, authReducer}