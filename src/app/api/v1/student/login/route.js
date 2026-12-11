import { route } from "@/lib/http";
import { loginStudent } from "@/services/studentService";

export const POST = route(loginStudent);
