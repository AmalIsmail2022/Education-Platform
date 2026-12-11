import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { markRead } from "@/services/notificationService";

export const PUT = route(markRead, verifyAnyToken);
