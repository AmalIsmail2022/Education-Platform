import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { setCurrentTerm } from "@/services/termService";

export const PUT = route(setCurrentTerm, verifyTokenAndAdmin);
