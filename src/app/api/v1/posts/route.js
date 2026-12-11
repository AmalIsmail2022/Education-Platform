import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { createPost, getAllPosts } from "@/services/postService";

export const POST = route(createPost, verifyToken);
export const GET = route(getAllPosts);
