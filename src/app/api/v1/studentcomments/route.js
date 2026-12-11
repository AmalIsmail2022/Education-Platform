import { route } from "@/lib/http";
import { verifyToken, verifyTokenAndAdmin } from "@/lib/auth";
import { createStudentComment, getAllStudentComments } from "@/services/studentCommentService";

export const POST = route(createStudentComment, verifyToken);
export const GET = route(getAllStudentComments, verifyTokenAndAdmin);
