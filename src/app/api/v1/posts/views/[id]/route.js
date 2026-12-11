import { route } from "@/lib/http";
import { verifyToken } from "@/lib/auth";
import { getLectureViews, setExtraViews } from "@/services/playService";

export const GET = route(getLectureViews, verifyToken);
export const PUT = route(setExtraViews, verifyToken);
