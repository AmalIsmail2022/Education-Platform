import { route } from "@/lib/http";
import { listCourseQuizzes } from "@/services/quizService";

export const GET = route(listCourseQuizzes);
