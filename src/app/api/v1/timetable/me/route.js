import { route } from "@/lib/http";
import { myTimetable } from "@/services/scheduleService";

export const GET = route(myTimetable);
