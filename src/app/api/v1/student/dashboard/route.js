import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { studentDashboard } from "@/services/dashboardService";

export const GET = route(studentDashboard, verifyStudentToken);
