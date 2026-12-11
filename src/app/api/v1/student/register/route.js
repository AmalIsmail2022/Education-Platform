import { route } from "@/lib/http";
import { registerStudent } from "@/services/studentService";

export const POST = route(registerStudent);
