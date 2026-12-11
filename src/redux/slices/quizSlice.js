import { createSlice } from "@reduxjs/toolkit";

// quizzes / exams, the attempt being taken, results and certificates
const quizSlice = createSlice({
  name: "quiz",
  initialState: {
    courseQuizzes: null, // { courseId, canEdit, quizzes }
    quiz: null, // GET /quizzes/:id (teacher or student view)
    attempt: null, // { attempt, questions, serverNow } while taking it
    result: null, // the last submitted result shown
    results: null, // teacher: students' results
    certificate: null, // public certificate page
  },
  reducers: {
    setCourseQuizzes(state, action) {
      state.courseQuizzes = action.payload;
    },
    setQuiz(state, action) {
      state.quiz = action.payload;
    },
    setAttempt(state, action) {
      state.attempt = action.payload;
    },
    setResult(state, action) {
      state.result = action.payload;
    },
    setResults(state, action) {
      state.results = action.payload;
    },
    setCertificate(state, action) {
      state.certificate = action.payload;
    },
  },
});
export const quizReducer = quizSlice.reducer;
export const quizActions = quizSlice.actions;
