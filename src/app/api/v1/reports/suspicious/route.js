import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { suspiciousActivity } from "@/services/reportService";

export const GET = route(suspiciousActivity, verifyTokenAndAdmin);
