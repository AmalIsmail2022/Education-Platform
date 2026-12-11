import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { listConversations, startConversation } from "@/services/messageService";

export const GET = route(listConversations, verifyAnyToken);
export const POST = route(startConversation, verifyAnyToken);
