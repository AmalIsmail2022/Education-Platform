import { route } from "@/lib/http";
import { verifyStudentToken, verifyStudentOrAdminToken } from "@/lib/auth";
import {
  getOnePostStudent,
  deleteOnePostStudent,
  updateOnePostStudent,
} from "@/services/postStudentService";

export const GET = route(getOnePostStudent);
export const DELETE = route(deleteOnePostStudent, verifyStudentOrAdminToken);
export const PUT = route(updateOnePostStudent, verifyStudentToken);
