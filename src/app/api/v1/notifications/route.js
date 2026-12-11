import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { listNotifications } from "@/services/notificationService";

export const GET = route(listNotifications, verifyAnyToken);
