import { route } from "@/lib/http";
import { calendarFeed } from "@/services/scheduleService";

export const GET = route(calendarFeed);
