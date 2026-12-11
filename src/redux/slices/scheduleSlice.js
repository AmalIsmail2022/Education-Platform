import { createSlice } from "@reduxjs/toolkit";

// timetables, sessions, attendance and the calendar
const scheduleSlice = createSlice({
  name: "schedule",
  initialState: {
    classSlots: [], // admin: one class's weekly slots
    mySlots: null, // my week
    courseSessions: null, // { courseId, sessions, canManage, myStats }
    session: null, // roster page: { session, course, lectures, roster }
    myAttendance: null,
    courseAttendance: null,
    calendar: null, // { from, items }
  },
  reducers: {
    setClassSlots(state, action) {
      state.classSlots = action.payload;
    },
    setMySlots(state, action) {
      state.mySlots = action.payload;
    },
    setCourseSessions(state, action) {
      state.courseSessions = action.payload;
    },
    setSession(state, action) {
      state.session = action.payload;
    },
    setCheckIn(state, action) {
      if (state.session) Object.assign(state.session.session, action.payload);
    },
    setMyAttendance(state, action) {
      state.myAttendance = action.payload;
    },
    setCourseAttendance(state, action) {
      state.courseAttendance = action.payload;
    },
    setCalendar(state, action) {
      state.calendar = action.payload;
    },
  },
});
export const scheduleReducer = scheduleSlice.reducer;
export const scheduleActions = scheduleSlice.actions;
