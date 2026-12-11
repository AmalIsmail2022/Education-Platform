import { route } from "@/lib/http";
import { verifyCertificate } from "@/services/certificateService";

export const GET = route(verifyCertificate);
