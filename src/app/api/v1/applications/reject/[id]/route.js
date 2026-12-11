import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { rejectApplication } from "@/services/applicationService";

export const POST = route(rejectApplication, verifyTokenAndAdmin);
