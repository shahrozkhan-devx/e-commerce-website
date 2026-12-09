import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requirePublicSupabase } from "../supabase.js";
export const productsRouter = Router();
productsRouter.get("/", asyncHandler(async (_request, response, next) => {
    const client = requirePublicSupabase(response);
    if (!client)
        return;
    const { data, error } = await client
        .from("products")
        .select("id, name, description, category, price, image_url, stock, is_featured")
        .eq("is_active", true)
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false });
    if (error) {
        next(error);
        return;
    }
    response.json(data);
}));
