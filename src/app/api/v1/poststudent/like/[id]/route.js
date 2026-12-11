import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { toggleLike } from "@/services/postStudentService";

export const PUT = route(toggleLike, verifyToken);
