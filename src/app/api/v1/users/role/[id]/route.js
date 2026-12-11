import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { setUserRole } from "@/services/usersService";

export const PUT = route(setUserRole, verifyTokenAndAdmin);
