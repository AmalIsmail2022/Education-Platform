import { route } from "@/lib/http";
import { verifyStudentToken } from "@/lib/auth";
import { updateOnePostFile } from "@/services/postStudentService";

export const PUT = route(updateOnePostFile, verifyStudentToken);
