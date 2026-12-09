import { createClient } from "@supabase/supabase-js";
const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;

export const publicSupabase = url && anonKey
    ? createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    })
    : null;

export function createAuthenticatedSupabase(accessToken) {
    if (!url || !anonKey || !accessToken)
        return null;
    return createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
}

export function requirePublicSupabase(response) {
    if (!publicSupabase) {
        response.status(503).json({
            error: "The public catalog is not connected to Supabase. Configure SUPABASE_URL and SUPABASE_ANON_KEY.",
        });
        return null;
    }
    return publicSupabase;
}

