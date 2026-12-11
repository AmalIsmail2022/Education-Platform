import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { deleteNotification } from "@/services/notificationService";

export const DELETE = route(deleteNotification, verifyAnyToken);
