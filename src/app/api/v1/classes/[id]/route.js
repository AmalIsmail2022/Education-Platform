import { route } from "@/lib/http";
import { verifyToken, verifyTokenAndAdmin } from "@/lib/auth";
import { deleteClass, getOneClass, updateClass } from "@/services/classService";

export const GET = route(getOneClass, verifyToken);
export const PUT = route(updateClass, verifyTokenAndAdmin);
export const DELETE = route(deleteClass, verifyTokenAndAdmin);
