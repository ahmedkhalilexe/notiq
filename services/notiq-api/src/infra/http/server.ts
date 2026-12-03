import express from "express";
import { ErrorHandler, NotFoundHandler } from "./middleware/error-handler";
import { createDocsRoutes } from "./openapi/docs.routes";
import { API_BASE_PATH } from "./openapi/openapi";
import { createRoutes } from "./routes";

const app = express();
app.disable("x-powered-by");
app.use(express.json());
app.get("/health", (_, res) => res.json({ status: "ok" }));
app.use(createDocsRoutes());
app.use(API_BASE_PATH, createRoutes());

app.use(NotFoundHandler);
app.use(ErrorHandler);

export { app };
