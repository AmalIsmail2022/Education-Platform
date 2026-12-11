import { route } from "@/lib/http";
import { playLecture } from "@/services/playService";

export const POST = route(playLecture);
