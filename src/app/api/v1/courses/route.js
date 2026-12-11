import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { createCourse, listCourses } from "@/services/courseService";

export const GET = route(listCourses);
export const POST = route(createCourse, verifyToken);
