import "dotenv/config";
import cors from "cors";
import express from "express";
import { ordersRouter } from "./routes/orders.js";
import { productsRouter } from "./routes/products.js";
const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
        }
        callback(new Error("This origin is not allowed by the API."));
    },
}));
app.use(express.json({ limit: "32kb" }));
app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
});
app.use("/api/products", productsRouter);
app.use("/api/orders", ordersRouter);
app.use((_request, response) => {
    response.status(404).json({ error: "This API route does not exist." });
});
const errorHandler = (error, _request, response, _next) => {
    console.error("API request failed:", error);
    response.status(500).json({ error: "The request could not be completed. Please try again." });
};
app.use(errorHandler);
export default app;
