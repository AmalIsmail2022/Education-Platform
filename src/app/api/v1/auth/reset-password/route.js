import { route } from "@/lib/http";
import { resetPassword } from "@/services/passwordService";

export const POST = route(resetPassword);
