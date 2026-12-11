import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { getAllStudent } from "@/services/studentService";

export const GET = route(getAllStudent, verifyTokenAndAdmin);
