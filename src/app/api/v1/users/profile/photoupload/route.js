import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { proPhotoUpload } from "@/services/usersService";

export const POST = route(proPhotoUpload, verifyToken);
