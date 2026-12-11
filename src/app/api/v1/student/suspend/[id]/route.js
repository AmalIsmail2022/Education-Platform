import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { suspendStudent } from "@/services/studentService";

export const PUT = route(suspendStudent, verifyTokenAndAdmin);
