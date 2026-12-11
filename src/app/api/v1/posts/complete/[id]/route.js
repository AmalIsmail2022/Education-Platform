import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { completeLecture } from "@/services/progressService";

export const POST = route(completeLecture, verifyStudentToken);
