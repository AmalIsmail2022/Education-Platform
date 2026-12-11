import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { proPhotoUpload } from "@/services/studentService";

export const POST = route(proPhotoUpload, verifyStudentToken);
