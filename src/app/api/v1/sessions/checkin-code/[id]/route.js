import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { toggleCheckIn } from "@/services/scheduleService";

export const POST = route(toggleCheckIn, verifyToken);
