import { requirePublicSupabase } from "../supabase.js";
import { asyncHandler } from "./asyncHandler.js";
export const requireAuth = asyncHandler(async (request, response, next) => {
    const client = requirePublicSupabase(response);
    if (!client)
        return;
    const authorization = request.header("authorization");
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        response.status(401).json({ error: "Sign in to continue." });
        return;
    }
    const { data, error } = await client.auth.getUser(match[1]);
    if (error || !data.user) {
        response.status(401).json({ error: "Your session is invalid or has expired. Sign in again." });
        return;
    }
    request.userId = data.user.id;
    request.accessToken = match[1];
    next();
});
