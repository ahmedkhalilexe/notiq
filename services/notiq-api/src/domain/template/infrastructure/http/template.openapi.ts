import type { oas31 } from "openapi3-ts";
import {
  CHANNEL_INPUT,
  CHANNELS,
  envelope,
  errors,
  jsonBody,
  jsonResponse,
  NO_CONTENT,
  NULLABLE_TIMESTAMP,
  PAGINATION_PARAMS,
  schemaRef,
  TIMESTAMP,
  uuidPathParam,
} from "../../../../infra/http/openapi/components";
import { VARIABLE_KEY_PATTERN } from "../../domain/value-objects/template-placeholder";

const variableInput: oas31.SchemaObject = {
  type: "object",
  required: ["key"],
  properties: {
    key: {
      type: "string",
      maxLength: 64,
      pattern: VARIABLE_KEY_PATTERN.source,
    },
    required: { type: "boolean", default: false },
  },
};

const variablesInput: oas31.SchemaObject = {
  type: "array",
  items: variableInput,
  description:
    "Only marks placeholders as required. Every key must have a `{{key}}` placeholder in the subject or body, or the request fails with `TEMPLATE_VARIABLE_UNUSED`.",
};

const name: oas31.SchemaObject = {
  type: "string",
  minLength: 2,
  maxLength: 100,
};

const subject: oas31.SchemaObject = {
  type: ["string", "null"],
  minLength: 2,
  maxLength: 100,
};

const body: oas31.SchemaObject = {
  type: "string",
  minLength: 1,
  description: "May contain `{{key}}` placeholders.",
};

export const templateSchemas: Record<string, oas31.SchemaObject> = {
  Template: {
    type: "object",
    required: [
      "id",
      "name",
      "channel",
      "subject",
      "body",
      "variables",
      "created_at",
      "deleted_at",
    ],
    properties: {
      id: { type: "string", format: "uuid" },
      name: { type: "string" },
      channel: { type: "string", enum: CHANNELS },
      subject: { type: ["string", "null"] },
      body: { type: "string" },
      variables: {
        type: "array",
        description:
          "Derived from the placeholders in the subject and body; `required` comes from the request.",
        items: {
          type: "object",
          required: ["key", "required"],
          properties: {
            key: { type: "string" },
            required: { type: "boolean" },
          },
        },
      },
      created_at: TIMESTAMP,
      deleted_at: NULLABLE_TIMESTAMP,
    },
  },
  CreateTemplateRequest: {
    type: "object",
    required: ["name", "channel", "body"],
    description: "`subject` is required when `channel` is `email`.",
    properties: {
      name: { ...name, example: "Welcome" },
      channel: { ...CHANNEL_INPUT, example: "email" },
      subject: { ...subject, example: "Welcome, {{name}}" },
      body: { ...body, example: "Hi {{name}}, thanks for joining." },
      variables: {
        ...variablesInput,
        example: [{ key: "name", required: true }],
      },
    },
  },
  UpdateTemplateRequest: {
    type: "object",
    minProperties: 1,
    description:
      "At least one field. `subject` can be cleared only if the resulting channel is not `email`.",
    properties: {
      name,
      channel: CHANNEL_INPUT,
      subject,
      body,
      variables: variablesInput,
    },
  },
  TemplateList: {
    type: "object",
    required: ["templates", "message"],
    properties: {
      templates: { type: "array", items: schemaRef("Template") },
      message: { type: "string" },
    },
  },
  TemplateEnvelope: envelope("template", "Template"),
};

const idParam = uuidPathParam("id");

export const templatePaths: oas31.PathsObject = {
  "/templates": {
    post: {
      tags: ["Templates"],
      summary: "Create a template",
      operationId: "createTemplate",
      requestBody: jsonBody(schemaRef("CreateTemplateRequest")),
      responses: {
        "201": jsonResponse("Template created", schemaRef("TemplateEnvelope")),
        ...errors(400, 401, 409),
      },
    },
    get: {
      tags: ["Templates"],
      summary: "List templates",
      operationId: "listTemplates",
      parameters: [
        ...PAGINATION_PARAMS,
        { name: "channel", in: "query", schema: CHANNEL_INPUT },
      ],
      responses: {
        "200": jsonResponse("Templates", schemaRef("TemplateList")),
        ...errors(400, 401),
      },
    },
  },
  "/templates/{id}": {
    get: {
      tags: ["Templates"],
      summary: "Get a template",
      operationId: "getTemplate",
      parameters: [idParam],
      responses: {
        "200": jsonResponse("The template", schemaRef("TemplateEnvelope")),
        ...errors(400, 401, 404),
      },
    },
    patch: {
      tags: ["Templates"],
      summary: "Update a template",
      operationId: "updateTemplate",
      parameters: [idParam],
      requestBody: jsonBody(schemaRef("UpdateTemplateRequest")),
      responses: {
        "200": jsonResponse("Template updated", schemaRef("TemplateEnvelope")),
        ...errors(400, 401, 404, 409),
      },
    },
    delete: {
      tags: ["Templates"],
      summary: "Delete a template",
      operationId: "deleteTemplate",
      parameters: [idParam],
      responses: { "204": NO_CONTENT, ...errors(400, 401, 404) },
    },
  },
};
