import { createSlice } from "@reduxjs/toolkit";

const termSlice = createSlice({
  name: "term",
  initialState: {
    terms: [],
  },
  reducers: {
    setTerms(state, action) {
      state.terms = action.payload;
    },
  },
});
const termReducer = termSlice.reducer;
const termActions = termSlice.actions;
export { termActions, termReducer };
