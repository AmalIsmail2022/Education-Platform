import { route } from "@/lib/http";
import { verifyTokenAdminOrStudent, verifyTokenAndAdmin } from "@/lib/auth";
import { getStudentDevices, resetStudentDevices } from "@/services/studentService";

export const GET = route(getStudentDevices, verifyTokenAdminOrStudent);
export const DELETE = route(resetStudentDevices, verifyTokenAndAdmin);
