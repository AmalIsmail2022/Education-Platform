import { route } from "@/lib/http";
import { verifyToken, verifyTokenAndAdmin } from "@/lib/auth";
import { createClass, getClasses } from "@/services/classService";

export const GET = route(getClasses, verifyToken);
export const POST = route(createClass, verifyTokenAndAdmin);
