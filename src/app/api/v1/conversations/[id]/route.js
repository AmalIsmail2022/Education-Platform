import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { getConversation, sendMessage } from "@/services/messageService";

export const GET = route(getConversation, verifyAnyToken);
export const POST = route(sendMessage, verifyAnyToken);
