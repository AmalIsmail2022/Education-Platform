import { route } from "@/lib/http";
import { verifyTokenAndOnlyStudent, verifyTokenAdminOrStudent } from "@/lib/auth";
import {
  getOneStudent,
  updateOneStudent,
  deleteStudentAccount,
} from "@/services/studentService";

export const GET = route(getOneStudent);
export const PUT = route(updateOneStudent, verifyTokenAndOnlyStudent);
export const DELETE = route(deleteStudentAccount, verifyTokenAdminOrStudent);
