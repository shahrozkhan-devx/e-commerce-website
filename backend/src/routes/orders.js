import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { createAuthenticatedSupabase } from "../supabase.js";
export const ordersRouter = Router();
ordersRouter.post("/", requireAuth, asyncHandler(async (request, response, next) => {
    const body = request.body;
    if (!isOrderRequest(body)) {
        response.status(400).json({
            error: "Provide at least one product and a shipping address (up to 500 characters).",
        });
        return;
    }
    if (!request.userId) {
        response.status(401).json({ error: "Sign in to continue." });
        return;
    }
    const client = createAuthenticatedSupabase(request.accessToken);
    if (!client) {
        response.status(503).json({ error: "Order services are not connected to Supabase. Configure SUPABASE_URL and SUPABASE_ANON_KEY." });
        return;
    }
    const { data, error } = await client.rpc("place_order", {
        p_items: body.items.map((item) => ({
            product_id: item.productId,
            quantity: item.quantity,
        })),
        p_shipping_address: body.shippingAddress.trim(),
    });
    if (error) {
        if (error.message.includes("Insufficient stock")) {
            response.status(409).json({ error: "One or more items are no longer available in that quantity." });
            return;
        }
        if (error.message.includes("not available")) {
            response.status(409).json({ error: "One or more items are no longer available." });
            return;
        }
        next(error);
        return;
    }
    response.status(201).json(data);
}));
function isOrderRequest(value) {
    if (typeof value !== "object" || value === null)
        return false;
    if (!("shippingAddress" in value) || typeof value.shippingAddress !== "string")
        return false;
    if (value.shippingAddress.trim().length === 0 || value.shippingAddress.length > 500)
        return false;
    if (!("items" in value) || !Array.isArray(value.items) || value.items.length === 0 || value.items.length > 30)
        return false;
    return value.items.every((item) => typeof item === "object" &&
        item !== null &&
        "productId" in item &&
        typeof item.productId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.productId) &&
        "quantity" in item &&
        typeof item.quantity === "number" &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1 &&
        item.quantity <= 99);
}
