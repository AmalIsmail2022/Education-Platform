import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { saveReportComment } from "@/services/reportCardService";

// id = the student
export const PUT = route(saveReportComment, verifyToken);
