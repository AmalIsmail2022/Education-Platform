import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { acceptApplication } from "@/services/applicationService";

export const POST = route(acceptApplication, verifyTokenAndAdmin);
