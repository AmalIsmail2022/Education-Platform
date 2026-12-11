import { route } from "@/lib/http";
import { verifyAnyToken } from "@/lib/auth";
import { listContacts } from "@/services/messageService";

export const GET = route(listContacts, verifyAnyToken);
