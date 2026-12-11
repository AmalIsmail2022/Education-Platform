import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { createCategory, getAllCategories } from "@/services/categoryService";

export const POST = route(createCategory, verifyTokenAndAdmin);
export const GET = route(getAllCategories);
