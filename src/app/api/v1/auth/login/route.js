import { route } from "@/lib/http";
import { loginUser } from "@/services/authService";

export const POST = route(loginUser);
