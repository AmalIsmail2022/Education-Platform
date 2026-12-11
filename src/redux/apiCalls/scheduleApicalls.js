import { scheduleActions } from "../slices/scheduleSlice";
import request from "../../utils/request";
import { optionalAuthHeaders, studentOrAdminToken } from "../../utils/token";
import { toast } from "react-toastify";
import { errorText, serverText } from "../../i18n/core";

const asUser = (getState) => ({ headers: { Authorization: "Bearer " + getState().auth.user.token } });
const asStudent = (getState) => ({ headers: { Authorization: "Bearer " + getState().authstudent.student.token } });
// whoever is logged in (a student, or a teacher / admin)
const asAnyone = (getState) => optionalAuthHeaders(studentOrAdminToken(getState()));

// run a request, toast its message; returns the reply data or null
async function send(promise, { quiet = false } = {}) {
  try {
    const { data } = await promise;
    if (!quiet && data?.message) toast.success(serverText(data.message));
    return data ?? {};
  } catch (error) {
    toast.error(errorText(error));
    return null;
  }
}

/* ---------- timetable ---------- */

export function fetchClassSlots(classId) {
  return async (dispatch, getState) => {
    const data = await send(request.get("/api/v1/timetable", { params: { class: classId }, ...asUser(getState) }), { quiet: true });
    if (data) dispatch(scheduleActions.setClassSlots(data));
  };
}
export function addSlot(slot) {
  return async (dispatch, getState) => {
    const data = await send(request.post("/api/v1/timetable", slot, asUser(getState)));
    if (data) await dispatch(fetchClassSlots(slot.classGroup));
    return !!data;
  };
}
export function removeSlot(slotId, classId) {
  return async (dispatch, getState) => {
    if (await send(request.delete(`/api/v1/timetable/${slotId}`, asUser(getState)))) dispatch(fetchClassSlots(classId));
  };
}
export function fetchMyTimetable() {
  return async (dispatch, getState) => {
    const data = await send(request.get("/api/v1/timetable/me", asAnyone(getState)), { quiet: true });
    if (data) dispatch(scheduleActions.setMySlots(data));
  };
}

/* ---------- sessions ---------- */

export function fetchCourseSessions(courseId) {
  return async (dispatch, getState) => {
    try {
      const { data } = await request.get(`/api/v1/courses/sessions/${courseId}`, asAnyone(getState));
      dispatch(scheduleActions.setCourseSessions({ ...data, courseId }));
    } catch {
      // not in the course: the section just stays hidden
      dispatch(scheduleActions.setCourseSessions({ courseId, sessions: [], canManage: false, hidden: true }));
    }
  };
}
export function addSession(courseId, session) {
  return async (dispatch, getState) => {
    const data = await send(request.post(`/api/v1/courses/sessions/${courseId}`, session, asUser(getState)));
    if (data) await dispatch(fetchCourseSessions(courseId));
    return !!data;
  };
}
export function makeWeekSessions(courseId, week) {
  return async (dispatch, getState) => {
    const data = await send(request.post(`/api/v1/courses/sessions/week/${courseId}`, { week }, asUser(getState)));
    if (data) await dispatch(fetchCourseSessions(courseId));
    return data;
  };
}
export function checkIn(sessionId, code, courseId) {
  return async (dispatch, getState) => {
    const data = await send(request.post(`/api/v1/sessions/checkin/${sessionId}`, { code }, asStudent(getState)));
    if (data) await dispatch(fetchCourseSessions(courseId));
    return !!data;
  };
}
export function fetchSession(sessionId) {
  return async (dispatch, getState) => {
    const data = await send(request.get(`/api/v1/sessions/${sessionId}`, asUser(getState)), { quiet: true });
    if (data) dispatch(scheduleActions.setSession(data));
  };
}
export function updateSession(sessionId, changes) {
  return async (dispatch, getState) => {
    const data = await send(request.put(`/api/v1/sessions/${sessionId}`, changes, asUser(getState)));
    if (data) await dispatch(fetchSession(sessionId));
    return !!data;
  };
}
export function deleteSession(sessionId) {
  return async (dispatch, getState) => !!(await send(request.delete(`/api/v1/sessions/${sessionId}`, asUser(getState))));
}
export function saveRoster(sessionId, records) {
  return async (dispatch, getState) => {
    const data = await send(request.put(`/api/v1/sessions/roster/${sessionId}`, { records }, asUser(getState)));
    if (data) await dispatch(fetchSession(sessionId));
    return !!data;
  };
}
export function toggleCheckIn(sessionId, open) {
  return async (dispatch, getState) => {
    const data = await send(request.post(`/api/v1/sessions/checkin-code/${sessionId}`, { open }, asUser(getState)));
    if (data) dispatch(scheduleActions.setCheckIn({ checkInOpen: data.checkInOpen, checkInCode: data.checkInCode }));
  };
}

/* ---------- attendance + calendar ---------- */

export function fetchMyAttendance() {
  return async (dispatch, getState) => {
    const data = await send(request.get("/api/v1/student/attendance", asStudent(getState)), { quiet: true });
    if (data) dispatch(scheduleActions.setMyAttendance(data));
  };
}
export function fetchCourseAttendance(courseId) {
  return async (dispatch, getState) => {
    const data = await send(request.get(`/api/v1/courses/attendance/${courseId}`, asUser(getState)), { quiet: true });
    if (data) dispatch(scheduleActions.setCourseAttendance(data));
  };
}
export function fetchCalendar(from, to) {
  return async (dispatch, getState) => {
    const data = await send(
      request.get("/api/v1/calendar", { params: { from: from.toISOString(), to: to.toISOString() }, ...asAnyone(getState) }),
      { quiet: true }
    );
    if (data) dispatch(scheduleActions.setCalendar({ from: from.toISOString(), items: data }));
  };
}
export function fetchCalendarLink() {
  return async (dispatch, getState) => send(request.get("/api/v1/calendar/key", asAnyone(getState)), { quiet: true });
}
