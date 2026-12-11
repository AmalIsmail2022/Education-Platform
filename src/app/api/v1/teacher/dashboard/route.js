import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { teacherDashboard } from "@/services/dashboardService";

export const GET = route(teacherDashboard, verifyToken);
