import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { exportCsv } from "@/services/reportService";

export const GET = route(exportCsv, verifyTokenAndAdmin);
