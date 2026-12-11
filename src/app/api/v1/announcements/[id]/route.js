import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { deleteAnnouncement, updateAnnouncement } from "@/services/announcementService";

export const PUT = route(updateAnnouncement, verifyToken);
export const DELETE = route(deleteAnnouncement, verifyToken);
