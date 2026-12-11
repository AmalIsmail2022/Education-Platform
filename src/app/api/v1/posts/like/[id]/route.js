import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { toggleLike } from "@/services/postService";

export const PUT = route(toggleLike, verifyStudentToken);
