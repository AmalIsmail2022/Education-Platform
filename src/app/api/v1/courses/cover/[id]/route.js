import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { updateCourseCover } from "@/services/courseService";

export const PUT = route(updateCourseCover, verifyToken);
