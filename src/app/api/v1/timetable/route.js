import { route } from "@/lib/http";
import { verifyToken, verifyTokenAndAdmin } from "@/lib/auth";
import { createSlot, listSlots } from "@/services/scheduleService";

export const GET = route(listSlots, verifyToken);
export const POST = route(createSlot, verifyTokenAndAdmin);
