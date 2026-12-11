import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { deleteCourse, getCourse, updateCourse } from "@/services/courseService";

export const GET = route(getCourse);
export const PUT = route(updateCourse, verifyToken);
export const DELETE = route(deleteCourse, verifyToken);
