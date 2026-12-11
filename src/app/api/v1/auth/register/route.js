import { route } from "@/lib/http";
import { registerUser } from "@/services/authService";

export const POST = route(registerUser);
