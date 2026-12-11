import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { deleteSession, getSession, updateSession } from "@/services/scheduleService";

export const GET = route(getSession, verifyToken);
export const PUT = route(updateSession, verifyToken);
export const DELETE = route(deleteSession, verifyToken);
