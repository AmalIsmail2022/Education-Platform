import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { startQuiz } from "@/services/quizService";

export const POST = route(startQuiz, verifyStudentToken);
