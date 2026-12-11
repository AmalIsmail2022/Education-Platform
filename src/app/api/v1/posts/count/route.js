import { route } from "@/lib/http";
import { getPostsCount } from "@/services/postService";

export const GET = route(getPostsCount);
