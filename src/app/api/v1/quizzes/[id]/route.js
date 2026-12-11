import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { deleteQuiz, getQuiz, updateQuiz } from "@/services/quizService";

export const GET = route(getQuiz);
export const PUT = route(updateQuiz, verifyToken);
export const DELETE = route(deleteQuiz, verifyToken);
