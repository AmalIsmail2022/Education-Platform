import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { createWeekSessions } from "@/services/scheduleService";

export const POST = route(createWeekSessions, verifyToken);
