import express from "express";
import cors from "cors";
import healthRoutes from "./routes/health.routes";
import shopifyRoutes from "./routes/shopify.routes";
import { errorHandler } from "./middleware/errorHandler";

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(healthRoutes);
app.use("/api/v1/connections/shopify", shopifyRoutes);

app.use(errorHandler);

export default app;
