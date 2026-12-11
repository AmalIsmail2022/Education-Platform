import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { deleteTerm, updateTerm } from "@/services/termService";

export const PUT = route(updateTerm, verifyTokenAndAdmin);
export const DELETE = route(deleteTerm, verifyTokenAndAdmin);
