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
import { E164_PHONE_PATTERN } from "../../domain/value-objects/phone-number";

const channelValue: oas31.SchemaObject = {
  type: ["string", "null"],
  maxLength: 255,
  description:
    "Accepted only for `in_app`. `email` and `sms` are delivered to the subscriber's `email` and `phone`, so sending a value for them returns 400.",
};

const channelInput: oas31.SchemaObject = {
  type: "object",
  required: ["channel"],
  properties: {
    channel: CHANNEL_INPUT,
    enabled: { type: "boolean", default: true },
    value: channelValue,
  },
};

const channelsInput: oas31.SchemaObject = {
  type: "array",
  items: channelInput,
  description: "Each channel may appear only once.",
};

const phone: oas31.SchemaObject = {
  type: "string",
  pattern: E164_PHONE_PATTERN.source,
  description: "E.164 format.",
  example: "+14155552671",
};

const email: oas31.SchemaObject = {
  type: "string",
  format: "email",
  maxLength: 255,
  example: "jane@example.com",
};

const shortText: oas31.SchemaObject = { type: "string", maxLength: 255 };

/** Makes a field schema accept `null` (and `""`), which clears the field. */
function clearable(schema: oas31.SchemaObject): oas31.SchemaObject {
  return { anyOf: [schema, { type: "null" }, { const: "" }] };
}

const externalIdAlias = {
  ...shortText,
  deprecated: true,
  description: "Alias of `external_id`.",
};

export const subscriberSchemas: Record<string, oas31.SchemaObject> = {
  Subscriber: {
    type: "object",
    required: [
      "id",
      "tenant_id",
      "external_id",
      "name",
      "email",
      "phone",
      "channels",
      "created_at",
      "updated_at",
      "deleted_at",
    ],
    properties: {
      id: { type: "string", format: "uuid" },
      tenant_id: { type: "string", format: "uuid" },
      external_id: { type: ["string", "null"] },
      name: { type: ["string", "null"] },
      email: { type: ["string", "null"], format: "email" },
      phone: { type: ["string", "null"] },
      channels: {
        type: "array",
        items: {
          type: "object",
          required: ["channel", "enabled", "value"],
          properties: {
            channel: { type: "string", enum: CHANNELS },
            enabled: { type: "boolean" },
            value: { type: ["string", "null"] },
          },
        },
      },
      created_at: TIMESTAMP,
      updated_at: TIMESTAMP,
      deleted_at: NULLABLE_TIMESTAMP,
    },
  },
  CreateSubscriberRequest: {
    type: "object",
    description: "At least one of `external_id`, `email` or `phone`.",
    properties: {
      external_id: { ...shortText, example: "user_123" },
      externalId: externalIdAlias,
      name: { ...shortText, example: "Jane Doe" },
      email,
      phone,
      channels: channelsInput,
    },
  },
  UpdateSubscriberRequest: {
    type: "object",
    minProperties: 1,
    description:
      "At least one field. Send `null` to clear a field; clearing the last of `external_id`, `email` and `phone` returns 400.",
    properties: {
      external_id: clearable(shortText),
      externalId: clearable(externalIdAlias),
      name: clearable(shortText),
      email: clearable(email),
      phone: clearable(phone),
      channels: channelsInput,
    },
  },
  UpdatePreferenceRequest: {
    type: "object",
    required: ["channel", "enabled"],
    properties: {
      channel: CHANNEL_INPUT,
      enabled: { type: "boolean" },
      value: channelValue,
    },
  },
  SubscriberList: {
    type: "object",
    required: ["subscribers", "page", "limit", "message"],
    properties: {
      subscribers: { type: "array", items: schemaRef("Subscriber") },
      page: { type: "integer" },
      limit: { type: "integer" },
      message: { type: "string" },
    },
  },
  SubscriberEnvelope: envelope("subscriber", "Subscriber"),
};

const idParam = uuidPathParam("id");

export const subscriberPaths: oas31.PathsObject = {
  "/subscribers": {
    post: {
      tags: ["Subscribers"],
      summary: "Create a subscriber",
      operationId: "createSubscriber",
      requestBody: jsonBody(schemaRef("CreateSubscriberRequest")),
      responses: {
        "201": jsonResponse(
          "Subscriber created",
          schemaRef("SubscriberEnvelope"),
        ),
        ...errors(400, 401, 409),
      },
    },
    get: {
      tags: ["Subscribers"],
      summary: "List subscribers",
      operationId: "listSubscribers",
      parameters: [
        ...PAGINATION_PARAMS,
        { name: "channel", in: "query", schema: CHANNEL_INPUT },
        { name: "enabled", in: "query", schema: { type: "boolean" } },
      ],
      responses: {
        "200": jsonResponse("Subscribers", schemaRef("SubscriberList")),
        ...errors(400, 401),
      },
    },
  },
  "/subscribers/{id}": {
    get: {
      tags: ["Subscribers"],
      summary: "Get a subscriber",
      operationId: "getSubscriber",
      parameters: [idParam],
      responses: {
        "200": jsonResponse("The subscriber", schemaRef("SubscriberEnvelope")),
        ...errors(400, 401, 404),
      },
    },
    patch: {
      tags: ["Subscribers"],
      summary: "Update a subscriber",
      operationId: "updateSubscriber",
      parameters: [idParam],
      requestBody: jsonBody(schemaRef("UpdateSubscriberRequest")),
      responses: {
        "200": jsonResponse(
          "Subscriber updated",
          schemaRef("SubscriberEnvelope"),
        ),
        ...errors(400, 401, 404, 409),
      },
    },
    delete: {
      tags: ["Subscribers"],
      summary: "Delete a subscriber",
      operationId: "deleteSubscriber",
      parameters: [idParam],
      responses: { "204": NO_CONTENT, ...errors(400, 401, 404) },
    },
  },
  "/subscribers/{id}/preferences": {
    patch: {
      tags: ["Subscribers"],
      summary: "Set one channel preference",
      operationId: "updateSubscriberPreference",
      parameters: [idParam],
      requestBody: jsonBody(schemaRef("UpdatePreferenceRequest")),
      responses: {
        "200": jsonResponse(
          "Preference updated",
          schemaRef("SubscriberEnvelope"),
        ),
        ...errors(400, 401, 404),
      },
    },
  },
};
