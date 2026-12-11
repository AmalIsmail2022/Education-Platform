import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { unreadCount } from "@/services/notificationService";

// polled by the header bell every minute
export const GET = route(unreadCount, verifyAnyToken);
