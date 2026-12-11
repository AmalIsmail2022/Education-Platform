import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { courseAttendance } from "@/services/scheduleService";

export const GET = route(courseAttendance, verifyToken);
