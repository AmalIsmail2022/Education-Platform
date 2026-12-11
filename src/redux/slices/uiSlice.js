import { createSlice } from "@reduxjs/toolkit";

// site-wide UI settings; lang starts from the "lang" cookie (see app/layout.js)
const uiSlice = createSlice({
  name: "ui",
  initialState: {
    lang: "en",
  },
  reducers: {
    setLang(state, action) {
      state.lang = action.payload;
    },
  },
});
const uiReducer = uiSlice.reducer;
const uiActions = uiSlice.actions;
export { uiActions, uiReducer };
