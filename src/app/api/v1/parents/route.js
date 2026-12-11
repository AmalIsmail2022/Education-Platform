import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { createParent, listParents } from "@/services/parentService";

export const GET = route(listParents, verifyTokenAndAdmin);
export const POST = route(createParent, verifyTokenAndAdmin);
