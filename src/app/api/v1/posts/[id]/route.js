import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { getOnePost, deleteOnePost, updateOnePost } from "@/services/postService";

export const GET = route(getOnePost);
export const DELETE = route(deleteOnePost, verifyToken);
export const PUT = route(updateOnePost, verifyToken);
