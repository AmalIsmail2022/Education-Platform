import { route } from "@/lib/http";
import { verifyStudentToken, verifyTokenAndAdmin } from "@/lib/auth";
import { createComment, getAllComments } from "@/services/commentService";

export const POST = route(createComment, verifyStudentToken);
export const GET = route(getAllComments, verifyTokenAndAdmin);
