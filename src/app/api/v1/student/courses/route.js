import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { myCourses } from "@/services/courseService";

export const GET = route(myCourses, verifyStudentToken);
