import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { atRiskStudents } from "@/services/reportService";

export const GET = route(atRiskStudents, verifyTokenAndAdmin);
