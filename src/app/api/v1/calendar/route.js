import { route } from "@/lib/http";
import { getCalendar } from "@/services/scheduleService";

export const GET = route(getCalendar);
