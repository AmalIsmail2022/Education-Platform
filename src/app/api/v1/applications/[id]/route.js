import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { deleteApplication, getApplication, updateApplication } from "@/services/applicationService";

export const GET = route(getApplication, verifyTokenAndAdmin);
export const PUT = route(updateApplication, verifyTokenAndAdmin);
export const DELETE = route(deleteApplication, verifyTokenAndAdmin);
