import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { myAttendance } from "@/services/scheduleService";

export const GET = route(myAttendance, verifyStudentToken);
