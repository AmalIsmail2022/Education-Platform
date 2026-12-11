import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { issueCertificate } from "@/services/certificateService";

export const POST = route(issueCertificate, verifyStudentToken);
