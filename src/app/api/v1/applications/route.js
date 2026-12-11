import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { createApplication, listApplications } from "@/services/applicationService";

// POST is the public admission form
export const POST = route(createApplication);
export const GET = route(listApplications, verifyTokenAndAdmin);
