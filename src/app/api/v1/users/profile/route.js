import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { getAllUsers } from "@/services/usersService";

export const GET = route(getAllUsers, verifyTokenAndAdmin);
