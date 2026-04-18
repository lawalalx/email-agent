// app.ts
import express from "express";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger";
import uploadRoute from "./routes/upload.route";

const app = express();

app.use(express.json());

// Swagger UI
const swaggerHandler = [swaggerUi.serve, swaggerUi.setup(swaggerSpec)];
app.use("/docs", ...swaggerHandler as any);

// Routes
app.use("/api/upload", uploadRoute);

export default app;
