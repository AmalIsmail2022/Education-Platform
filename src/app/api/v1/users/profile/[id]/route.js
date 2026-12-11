import { route } from "@/lib/http";
import { verifyTokenAndOnlyUser, verifyTokenAdminOrUser } from "@/lib/auth";
import { getOneUser, updateOneUser, deleteUserAccount } from "@/services/usersService";

export const GET = route(getOneUser);
export const PUT = route(updateOneUser, verifyTokenAndOnlyUser);
export const DELETE = route(deleteUserAccount, verifyTokenAdminOrUser);
