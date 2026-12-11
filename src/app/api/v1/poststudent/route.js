import { route } from "@/lib/http";
import { verifyStudentToken, verifyTokenAndAdmin } from "@/lib/auth";
import { createPostStudent, getAllPostStudent } from "@/services/postStudentService";

export const POST = route(createPostStudent, verifyStudentToken);
export const GET = route(getAllPostStudent, verifyTokenAndAdmin);
