import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { createQuiz } from "@/services/quizService";

export const POST = route(createQuiz, verifyToken);
