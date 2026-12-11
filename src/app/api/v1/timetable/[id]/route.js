import { route } from "@/lib/http";
import { verifyTokenAndAdmin } from "@/lib/auth";
import { deleteSlot } from "@/services/scheduleService";

export const DELETE = route(deleteSlot, verifyTokenAndAdmin);
