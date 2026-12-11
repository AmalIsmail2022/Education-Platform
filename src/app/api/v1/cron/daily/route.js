import { route } from "@/lib/http";
import { runDaily } from "@/services/cronService";

// the scheduler sends CRON_SECRET (checked by the service)
export const GET = route(runDaily);
