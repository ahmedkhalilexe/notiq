import type { oas31 } from "openapi3-ts";

type Schema = oas31.SchemaObject;
type Response = oas31.ResponseObject;

/** `$ref` to a schema in `components.schemas`. */
export function schemaRef(name: string): oas31.ReferenceObject {
  return { $ref: `#/components/schemas/${name}` };
}

/** A JSON response whose body is `schema`. */
export function jsonResponse(
  description: string,
  schema: Schema | oas31.ReferenceObject,
): Response {
  return { description, content: { "application/json": { schema } } };
}

/** A required JSON request body. */
export function jsonBody(
  schema: Schema | oas31.ReferenceObject,
): oas31.RequestBodyObject {
  return { required: true, content: { "application/json": { schema } } };
}

/** Wraps a resource the way the controllers do: `{ [key]: resource, message }`. */
export function envelope(key: string, resourceSchema: string): Schema {
  return {
    type: "object",
    required: [key, "message"],
    properties: {
      [key]: schemaRef(resourceSchema),
      message: { type: "string" },
    },
  };
}

export const ERROR_RESPONSES = {
  400: "BadRequest",
  401: "Unauthorized",
  404: "NotFound",
  409: "Conflict",
} as const;

type ErrorStatus = keyof typeof ERROR_RESPONSES;

/** `$ref`s to the shared error responses for the given statuses. */
export function errors(
  ...statuses: ErrorStatus[]
): Record<string, oas31.ReferenceObject> {
  return Object.fromEntries(
    statuses.map((status) => [
      String(status),
      { $ref: `#/components/responses/${ERROR_RESPONSES[status]}` },
    ]),
  );
}

export const NO_CONTENT: Response = { description: "No content" };

/** Default security for every operation: the JWT bearer token. */
export const BEARER: oas31.SecurityRequirementObject[] = [{ bearerAuth: [] }];

/** Overrides the default for operations that need no authentication. */
export const PUBLIC: oas31.SecurityRequirementObject[] = [];

export function uuidPathParam(name: string): oas31.ParameterObject {
  return {
    name,
    in: "path",
    required: true,
    schema: { type: "string", format: "uuid" },
  };
}

export const PAGINATION_PARAMS: oas31.ParameterObject[] = [
  {
    name: "page",
    in: "query",
    schema: { type: "integer", minimum: 1, default: 1 },
  },
  {
    name: "limit",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 100, default: 10 },
  },
];

/** Channels as stored and returned. */
export const CHANNELS = ["email", "sms", "in_app"];

/** Channels as accepted in input; `in-app` is normalised to `in_app`. */
export const CHANNEL_INPUT: Schema = {
  type: "string",
  enum: [...CHANNELS, "in-app"],
  description: "`in-app` is accepted and stored as `in_app`.",
};

export const TIMESTAMP: Schema = { type: "string", format: "date-time" };
export const NULLABLE_TIMESTAMP: Schema = {
  type: ["string", "null"],
  format: "date-time",
};

function errorResponse(description: string, example: string): Response {
  return {
    description,
    content: {
      "application/json": {
        schema: schemaRef("Error"),
        example: { status: "error", code: example, message: "..." },
      },
    },
  };
}

export const sharedComponents: oas31.ComponentsObject = {
  securitySchemes: {
    bearerAuth: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
      description: "Access token from `POST /auth/login`.",
    },
  },
  schemas: {
    Error: {
      type: "object",
      required: ["status", "code", "message"],
      properties: {
        status: { type: "string", const: "error" },
        code: {
          type: "string",
          description:
            "Machine-readable error code, e.g. `VALIDATION_ERROR`, `INVALID_JSON`, `UNAUTHORIZED`, `ROUTE_NOT_FOUND`, `CONFLICT`.",
        },
        message: { type: "string" },
      },
    },
  },
  responses: {
    BadRequest: errorResponse(
      "Validation failed or the body is not valid JSON",
      "VALIDATION_ERROR",
    ),
    Unauthorized: errorResponse(
      "Missing, invalid or expired credentials",
      "UNAUTHORIZED",
    ),
    NotFound: errorResponse(
      "Resource not found (also returned for other tenants' resources)",
      "NOT_FOUND_ERROR",
    ),
    Conflict: errorResponse("Resource already exists", "CONFLICT"),
  },
};
