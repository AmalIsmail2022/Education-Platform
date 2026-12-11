import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { gradeAnswer } from "@/services/progressService";

export const PUT = route(gradeAnswer, verifyToken);
