import { createSlice } from "@reduxjs/toolkit";
const studentProfileSlice = createSlice({
  name: "studentprofile",
  initialState: {
    studentProf: null,
    loading: false,
    isStudentProfileDeleted: false,
    studentsCount: null,
    studentProfs: [],
  },
  reducers: {
    setStudentProfile(state, action) {
      state.studentProf = action.payload;
    },
    setStudentDevices(state, action) {
      state.studentProfs = state.studentProfs.map((s) =>
        s._id === action.payload.id ? { ...s, devices: action.payload.devices } : s
      );
    },
    setStudentProfilePhoto(state, action) {
      state.studentProf.profilePhoto = action.payload;
    },
    updateStudentProfile(state, action) {
      state.studentProf = action.payload;
    },
    setLoading(state) {
      state.loading = true;
    },
    clearLoading(state) {
      state.loading = false;
    },
    setIsStudentProfileDeleted(state) {
      state.isStudentProfileDeleted = true;
      state.loading = false;
    },
    clearIsStudentProfileDeleted(state) {
      state.isStudentProfileDeleted = false;
    },
    setStudentsCount(state, action) {
      state.studentsCount = action.payload;
    },
    setStudentProfs(state, action) {
      state.studentProfs = action.payload;
    },
  },
});
const studentProfileReducer = studentProfileSlice.reducer;
const studentProfileActions = studentProfileSlice.actions;
export { studentProfileActions, studentProfileReducer };
