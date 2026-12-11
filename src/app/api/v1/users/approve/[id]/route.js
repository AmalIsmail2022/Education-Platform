import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { toggleApproval } from "@/services/usersService";

export const PUT = route(toggleApproval, verifyTokenAndAdmin);
