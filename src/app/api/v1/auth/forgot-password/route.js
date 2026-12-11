import { route } from "@/lib/http";
import { forgotPassword } from "@/services/passwordService";

export const POST = route(forgotPassword);
