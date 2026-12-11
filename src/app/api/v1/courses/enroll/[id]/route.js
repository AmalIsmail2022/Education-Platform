import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { toggleEnroll } from "@/services/courseService";

export const PUT = route(toggleEnroll, verifyStudentToken);
