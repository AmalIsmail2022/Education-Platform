import { route } from "@/lib/http";
import { verifyStudentToken, verifyStudentOrAdminToken } from "@/lib/auth";
import { deleteOneComment, updateComment } from "@/services/commentService";

export const DELETE = route(deleteOneComment, verifyStudentOrAdminToken);
export const PUT = route(updateComment, verifyStudentToken);
