import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./openapi";

/** Serves the OpenAPI document at `/openapi.json` and Swagger UI at `/docs`. */
export function createDocsRoutes(): Router {
  const router = Router();

  router.get("/openapi.json", (_req, res) => {
    res.json(openApiDocument);
  });

  router.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: "Notiq API docs",
      swaggerOptions: { persistAuthorization: true },
    }),
  );

  return router;
}
