import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { courseGradebook } from "@/services/progressService";

export const GET = route(courseGradebook, verifyToken);
