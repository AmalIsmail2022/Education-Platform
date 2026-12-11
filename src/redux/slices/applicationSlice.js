import { createSlice } from "@reduxjs/toolkit";

// admissions: the admin's list (with counts per status) and the open application
const applicationSlice = createSlice({
  name: "application",
  initialState: { list: [], counts: {}, current: null },
  reducers: {
    setList(state, action) {
      state.list = action.payload.applications;
      state.counts = action.payload.counts;
    },
    setCurrent(state, action) {
      state.current = action.payload;
    },
  },
});
export const applicationReducer = applicationSlice.reducer;
export const applicationActions = applicationSlice.actions;
