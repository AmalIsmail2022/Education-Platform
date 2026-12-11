import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { updateOnePostImage } from "@/services/postService";

export const PUT = route(updateOnePostImage, verifyToken);
