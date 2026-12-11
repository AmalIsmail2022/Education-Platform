import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { deleteOneStudentComment, updateStudentComment } from "@/services/studentCommentService";

export const DELETE = route(deleteOneStudentComment, verifyToken);
export const PUT = route(updateStudentComment, verifyToken);
