import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { myCertificates } from "@/services/certificateService";

export const GET = route(myCertificates, verifyStudentToken);
