import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { deleteParent, updateParent } from "@/services/parentService";

export const PUT = route(updateParent, verifyTokenAndAdmin);
export const DELETE = route(deleteParent, verifyTokenAndAdmin);
