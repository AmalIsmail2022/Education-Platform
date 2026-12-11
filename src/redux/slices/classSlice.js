import { createSlice } from "@reduxjs/toolkit";

const classSlice = createSlice({
  name: "classgroup",
  initialState: {
    // classes of the term shown in the admin list
    term: null,
    classes: [],
    // the class open on its own page
    classGroup: null,
  },
  reducers: {
    setClasses(state, action) {
      state.term = action.payload.term;
      state.classes = action.payload.classes;
    },
    deleteClass(state, action) {
      state.classes = state.classes.filter((c) => c._id !== action.payload);
    },
    setClass(state, action) {
      state.classGroup = action.payload;
    },
  },
});
const classReducer = classSlice.reducer;
const classActions = classSlice.actions;
export { classActions, classReducer };
