import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { submitAttempt } from "@/services/quizService";

export const POST = route(submitAttempt, verifyStudentToken);
