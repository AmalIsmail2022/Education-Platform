import { createSlice } from "@reduxjs/toolkit";

// report cards, the parent dashboard, and the admin's list of parent accounts
const reportSlice = createSlice({
  name: "report",
  initialState: { card: null, parentHome: null, parents: [] },
  reducers: {
    setCard(state, action) {
      state.card = action.payload;
    },
    setCardComment(state, action) {
      const { course, comment } = action.payload;
      if (!state.card?.courses) return;
      if (!course) state.card.generalComment = comment;
      else {
        const row = state.card.courses.find((c) => c.course._id === course);
        if (row) row.comment = comment;
      }
    },
    setParentHome(state, action) {
      state.parentHome = action.payload;
    },
    setParents(state, action) {
      state.parents = action.payload;
    },
    saveParent(state, action) {
      const i = state.parents.findIndex((p) => p._id === action.payload._id);
      if (i === -1) state.parents.push(action.payload);
      else state.parents[i] = action.payload;
      state.parents.sort((a, b) => a.parentname.localeCompare(b.parentname));
    },
    removeParent(state, action) {
      state.parents = state.parents.filter((p) => p._id !== action.payload);
    },
  },
});
export const reportReducer = reportSlice.reducer;
export const reportActions = reportSlice.actions;
