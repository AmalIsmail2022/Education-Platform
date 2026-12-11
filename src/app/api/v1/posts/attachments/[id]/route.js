import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { addAttachment, removeAttachment } from "@/services/postService";

export const POST = route(addAttachment, verifyToken);
export const DELETE = route(removeAttachment, verifyToken);
