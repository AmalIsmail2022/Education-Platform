import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { reportsOverview } from "@/services/reportService";

export const GET = route(reportsOverview, verifyTokenAndAdmin);
