// Students delete their own comments/answers; the admin dashboard deletes
// anyone's with the (admin) teacher token.
export const studentOrAdminToken = (state) =>
  state.authstudent.student?.token ?? state.auth.user?.token;

// headers for public requests that return more to logged-in viewers
// (e.g. a student's own phone number on their profile)
export function optionalAuthHeaders(token) {
  return token ? { headers: { Authorization: "Bearer " + token } } : {};
}

// the account the bell and messages work for: the teacher/admin login first,
// then the student, then the parent (one browser can hold several logins)
export const activeToken = (state) =>
  state.auth.user?.token ?? state.authstudent.student?.token ?? state.authparent.parent?.token ?? null;
