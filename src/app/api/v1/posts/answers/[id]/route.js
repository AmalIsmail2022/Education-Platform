import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { getLessonAnswers } from "@/services/postService";

export const GET = route(getLessonAnswers, verifyToken);
