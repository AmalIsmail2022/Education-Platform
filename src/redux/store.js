import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "./slices/authSlice";
import { profileReducer } from "./slices/profileSlice";
import { postReducer } from "./slices/postSlice";
import { categoryReducer } from "./slices/categorySlice";
import { commentReducer } from "./slices/commentSlice";
import { studentReducer } from "./slices/studentSlice";
import { studentProfileReducer } from "./slices/studentProfileSlice";
import { postStudentReducer } from "./slices/postStudentSlice";
import { studentCommentReducer } from "./slices/studentCommentSlice";
import { uiReducer } from "./slices/uiSlice";
import { termReducer } from "./slices/termSlice";
import { classReducer } from "./slices/classSlice";
import { courseReducer } from "./slices/courseSlice";
import { walletReducer } from "./slices/walletSlice";
import { scheduleReducer } from "./slices/scheduleSlice";
import { dashboardReducer } from "./slices/dashboardSlice";
import { quizReducer } from "./slices/quizSlice";
import { parentReducer } from "./slices/parentSlice";
import { reportReducer } from "./slices/reportSlice";
import { applicationReducer } from "./slices/applicationSlice";
import { feesReducer } from "./slices/feesSlice";
import { notifyReducer } from "./slices/notifySlice";

// one store per browser tab (created in StoreProvider), never shared between requests;
// lang comes from the cookie so the first render is already in the right language
export function makeStore(lang = "en") {
  return configureStore({
    preloadedState: { ui: { lang } },
    reducer: {
      auth: authReducer,
      authstudent: studentReducer,
      profile: profileReducer,
      studentprofile: studentProfileReducer,
      post: postReducer,
      poststudent: postStudentReducer,
      category: categoryReducer,
      comment: commentReducer,
      studentcomment: studentCommentReducer,
      ui: uiReducer,
      term: termReducer,
      classgroup: classReducer,
      course: courseReducer,
      wallet: walletReducer,
      schedule: scheduleReducer,
      dashboard: dashboardReducer,
      quiz: quizReducer,
      authparent: parentReducer,
      report: reportReducer,
      application: applicationReducer,
      fees: feesReducer,
      notify: notifyReducer,
    },
  });
}
