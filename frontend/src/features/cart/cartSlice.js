import { createSlice } from "@reduxjs/toolkit";
const readStoredItems = () => {
    try {
        const stored = localStorage.getItem("forma-cart");
        const parsed = stored ? JSON.parse(stored) : [];
        if (!Array.isArray(parsed))
            return [];
        return parsed.filter((item) => typeof item === "object" &&
            item !== null &&
            "productId" in item &&
            typeof item.productId === "string" &&
            "quantity" in item &&
            typeof item.quantity === "number");
    }
    catch {
        return [];
    }
};
const initialState = { items: readStoredItems() };
const cartSlice = createSlice({
    name: "cart",
    initialState,
    reducers: {
        addToCart(state, action) {
            const item = state.items.find((entry) => entry.productId === action.payload.productId);
            if (item)
                item.quantity += 1;
            else
                state.items.push({ ...action.payload, quantity: 1 });
        },
        removeFromCart(state, action) {
            state.items = state.items.filter((item) => item.productId !== action.payload);
        },
        changeQuantity(state, action) {
            const item = state.items.find((entry) => entry.productId === action.payload.productId);
            if (!item)
                return;
            if (action.payload.quantity <= 0) {
                state.items = state.items.filter((entry) => entry.productId !== action.payload.productId);
            }
            else {
                item.quantity = Math.min(action.payload.quantity, 99);
            }
        },
        clearCart(state) {
            state.items = [];
        },
    },
});
export const { addToCart, removeFromCart, changeQuantity, clearCart } = cartSlice.actions;
export default cartSlice.reducer;
