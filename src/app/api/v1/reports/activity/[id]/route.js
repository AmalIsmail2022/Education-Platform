import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { studentActivity } from "@/services/reportService";

// id = the student
export const GET = route(studentActivity, verifyTokenAndAdmin);
