import type { oas31 } from "openapi3-ts";
import {
  subscriberPaths,
  subscriberSchemas,
} from "../../../domain/subscriber/infrastructure/http/subscriber.openapi";
import {
  templatePaths,
  templateSchemas,
} from "../../../domain/template/infrastructure/http/template.openapi";
import {
  tenantPaths,
  tenantSchemas,
} from "../../../domain/tenant/infrastructure/http/tenant.openapi";
import { BEARER, sharedComponents } from "./components";

/** Prefix the API routes are mounted under; paths in the document are relative to it. */
export const API_BASE_PATH = "/v1/api";

const DESCRIPTION = `
Notiq notification API.

**Authentication.** Sign up with \`POST /tenants\`, then call \`POST /auth/login\`
and send the returned token as \`Authorization: Bearer <access_token>\`.

**Errors.** Every error, including unknown routes and malformed bodies, is JSON
shaped like \`{ "status": "error", "code": "...", "message": "..." }\`.
Any route may also answer \`413 PAYLOAD_TOO_LARGE\` (body over 100 KB) or
\`500 INTERNAL_ERROR\`.
`.trim();

export const openApiDocument: oas31.OpenAPIObject = {
  openapi: "3.1.0",
  info: {
    title: "Notiq API",
    version: "1.0.0",
    description: DESCRIPTION,
  },
  servers: [{ url: API_BASE_PATH }],
  security: BEARER,
  tags: [
    { name: "Auth", description: "Exchange credentials for an access token." },
    { name: "Tenants", description: "Sign up and manage your tenant account." },
    {
      name: "API keys",
      description:
        "Keys for the notification-trigger routes (`x-api-key` header).",
    },
    { name: "Templates", description: "Notification templates per channel." },
    {
      name: "Subscribers",
      description: "Recipients and their channel preferences.",
    },
  ],
  paths: {
    ...tenantPaths,
    ...templatePaths,
    ...subscriberPaths,
  },
  components: {
    ...sharedComponents,
    schemas: {
      ...sharedComponents.schemas,
      ...tenantSchemas,
      ...templateSchemas,
      ...subscriberSchemas,
    },
  },
};
