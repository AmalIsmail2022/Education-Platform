import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { quizResults } from "@/services/quizService";

export const GET = route(quizResults, verifyToken);
