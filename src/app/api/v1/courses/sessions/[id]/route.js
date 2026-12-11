import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { createSession, listCourseSessions } from "@/services/scheduleService";

export const GET = route(listCourseSessions);
export const POST = route(createSession, verifyToken);
