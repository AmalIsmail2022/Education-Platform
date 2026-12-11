import { route } from "@/lib/http";
import { verifyParentToken } from "@/lib/auth";
import { parentDashboard } from "@/services/parentService";

export const GET = route(parentDashboard, verifyParentToken);
