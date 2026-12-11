import { route } from "@/lib/http";
import { verifyToken, verifyTokenAndAdmin } from "@/lib/auth";
import { createTerm, getAllTerms } from "@/services/termService";

export const GET = route(getAllTerms, verifyToken);
export const POST = route(createTerm, verifyTokenAndAdmin);
