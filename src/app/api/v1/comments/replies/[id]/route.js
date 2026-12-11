import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { deleteReply, replyToComment } from "@/services/commentService";

// id = the question (a lecture comment)
export const POST = route(replyToComment, verifyAnyToken);
export const DELETE = route(deleteReply, verifyAnyToken);
