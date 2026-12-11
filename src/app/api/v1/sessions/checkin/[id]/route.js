import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { checkIn } from "@/services/scheduleService";

export const POST = route(checkIn, verifyStudentToken);
