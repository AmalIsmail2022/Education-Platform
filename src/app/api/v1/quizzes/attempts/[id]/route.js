import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { getAttempt, saveAnswers } from "@/services/quizService";

export const GET = route(getAttempt);
export const PUT = route(saveAnswers, verifyStudentToken);
