import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { getReportCard } from "@/services/reportCardService";

// id = the student
export const GET = route(getReportCard, verifyAnyToken);
