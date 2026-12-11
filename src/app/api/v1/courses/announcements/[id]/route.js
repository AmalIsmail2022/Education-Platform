import { route } from "@/lib/http";
import { verifyAnyToken, verifyToken } from "@/lib/auth";
import { createAnnouncement, listAnnouncements } from "@/services/announcementService";

// id = the course
export const GET = route(listAnnouncements, verifyAnyToken);
export const POST = route(createAnnouncement, verifyToken);
