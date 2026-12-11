import { route } from "@/lib/http";
import { getCalendarLink } from "@/services/scheduleService";

export const GET = route(getCalendarLink);
