import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { saveRoster } from "@/services/scheduleService";

export const PUT = route(saveRoster, verifyToken);
