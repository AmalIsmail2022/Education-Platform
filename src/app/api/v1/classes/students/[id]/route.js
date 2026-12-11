import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { updateClassStudents } from "@/services/classService";

export const PUT = route(updateClassStudents, verifyTokenAndAdmin);
