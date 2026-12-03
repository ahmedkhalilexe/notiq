import type { oas31 } from "openapi3-ts";
import {
  envelope,
  errors,
  jsonBody,
  jsonResponse,
  NO_CONTENT,
  NULLABLE_TIMESTAMP,
  PUBLIC,
  schemaRef,
  TIMESTAMP,
  uuidPathParam,
} from "../../../../infra/http/openapi/components";

export const tenantSchemas: Record<string, oas31.SchemaObject> = {
  Tenant: {
    type: "object",
    required: ["id", "name", "email", "created_at", "deleted_at"],
    properties: {
      id: { type: "string", format: "uuid" },
      name: { type: "string" },
      email: { type: "string", format: "email" },
      created_at: TIMESTAMP,
      deleted_at: NULLABLE_TIMESTAMP,
    },
  },
  CreateTenantRequest: {
    type: "object",
    required: ["name", "email", "password"],
    properties: {
      name: {
        type: "string",
        minLength: 2,
        maxLength: 100,
        pattern: "^[a-zA-Z0-9\\s\\-_]+$",
        example: "Acme",
      },
      email: {
        type: "string",
        format: "email",
        maxLength: 255,
        example: "owner@acme.test",
      },
      password: {
        type: "string",
        minLength: 8,
        maxLength: 128,
        description:
          "Must contain an uppercase letter, a lowercase letter, a digit and one of `@$!%*?&`; only those characters are allowed.",
        example: "Str0ng!Pass",
      },
    },
  },
  LoginRequest: {
    type: "object",
    required: ["email", "password"],
    properties: {
      email: { type: "string", maxLength: 255, example: "owner@acme.test" },
      password: { type: "string", maxLength: 128, example: "Str0ng!Pass" },
    },
  },
  LoginResponse: {
    type: "object",
    required: ["access_token", "token_type", "expires_in", "tenant"],
    properties: {
      access_token: { type: "string" },
      token_type: { type: "string", const: "Bearer" },
      expires_in: {
        type: "integer",
        description: "Token lifetime in seconds.",
      },
      tenant: schemaRef("Tenant"),
    },
  },
  ApiKey: {
    type: "object",
    required: ["id", "tenant_id", "name", "status", "created_at", "revoked_at"],
    properties: {
      id: { type: "string", format: "uuid" },
      tenant_id: { type: "string", format: "uuid" },
      name: { type: "string" },
      status: { type: "string", enum: ["active", "revoked"] },
      created_at: TIMESTAMP,
      revoked_at: NULLABLE_TIMESTAMP,
    },
  },
  CreateApiKeyRequest: {
    type: "object",
    required: ["name"],
    properties: {
      name: {
        type: "string",
        minLength: 1,
        maxLength: 255,
        example: "Production",
      },
    },
  },
  CreateApiKeyResponse: {
    type: "object",
    required: ["message", "api_key", "key"],
    properties: {
      message: { type: "string" },
      api_key: {
        type: "string",
        pattern: "^ntk_[0-9a-f]{32}$",
        description: "The plaintext key. It is returned only once.",
      },
      key: schemaRef("ApiKey"),
    },
  },
  ApiKeyList: {
    type: "object",
    required: ["api_keys", "message"],
    properties: {
      api_keys: { type: "array", items: schemaRef("ApiKey") },
      message: { type: "string" },
    },
  },
  TenantEnvelope: envelope("tenant", "Tenant"),
  ApiKeyEnvelope: envelope("key", "ApiKey"),
};

export const tenantPaths: oas31.PathsObject = {
  "/auth/login": {
    post: {
      tags: ["Auth"],
      summary: "Log in and get an access token",
      operationId: "login",
      security: PUBLIC,
      requestBody: jsonBody(schemaRef("LoginRequest")),
      responses: {
        "200": jsonResponse("Logged in", schemaRef("LoginResponse")),
        ...errors(400, 401),
      },
    },
  },
  "/tenants": {
    post: {
      tags: ["Tenants"],
      summary: "Sign up a tenant",
      description: "Public. Log in afterwards with `POST /auth/login`.",
      operationId: "createTenant",
      security: PUBLIC,
      requestBody: jsonBody(schemaRef("CreateTenantRequest")),
      responses: {
        "201": jsonResponse("Tenant created", schemaRef("TenantEnvelope")),
        ...errors(400, 409),
      },
    },
  },
  "/tenants/me": {
    get: {
      tags: ["Tenants"],
      summary: "Get the authenticated tenant",
      operationId: "getMe",
      responses: {
        "200": jsonResponse("The tenant", schemaRef("TenantEnvelope")),
        ...errors(401),
      },
    },
    delete: {
      tags: ["Tenants"],
      summary: "Delete the authenticated tenant",
      description: "Soft-deletes the tenant and revokes all of its API keys.",
      operationId: "deleteMe",
      responses: { "204": NO_CONTENT, ...errors(401) },
    },
  },
  "/api-keys": {
    post: {
      tags: ["API keys"],
      summary: "Create an API key",
      operationId: "createApiKey",
      requestBody: jsonBody(schemaRef("CreateApiKeyRequest")),
      responses: {
        "201": jsonResponse(
          "API key created",
          schemaRef("CreateApiKeyResponse"),
        ),
        ...errors(400, 401),
      },
    },
    get: {
      tags: ["API keys"],
      summary: "List API keys",
      description: "Plaintext keys and hashes are never returned.",
      operationId: "listApiKeys",
      responses: {
        "200": jsonResponse("The tenant's API keys", schemaRef("ApiKeyList")),
        ...errors(401),
      },
    },
  },
  "/api-keys/{keyId}": {
    delete: {
      tags: ["API keys"],
      summary: "Revoke an API key",
      description:
        "Revoked keys are kept with a `revoked_at` timestamp. Revoking twice returns 409.",
      operationId: "revokeApiKey",
      parameters: [uuidPathParam("keyId")],
      responses: {
        "200": jsonResponse("API key revoked", schemaRef("ApiKeyEnvelope")),
        ...errors(400, 401, 404, 409),
      },
    },
  },
};
