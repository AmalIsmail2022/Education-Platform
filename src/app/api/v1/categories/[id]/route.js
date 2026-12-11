import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { deleteOneCategory } from "@/services/categoryService";

export const DELETE = route(deleteOneCategory, verifyTokenAndAdmin);
