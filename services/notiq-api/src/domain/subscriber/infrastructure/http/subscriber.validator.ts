import Joi from "joi";
import { E164_PHONE_PATTERN } from "../../domain/value-objects/phone-number";

const allowedChannels = ["email", "sms", "in_app", "in-app"];

const normalizeChannel = (channel: string): string =>
  channel === "in-app" ? "in_app" : channel;

// email and sms are delivered to the subscriber's email and phone, so only
// in_app accepts a value of its own.
const channelValueSchema = Joi.when("channel", {
  is: Joi.valid("in_app", "in-app"),
  // biome-ignore lint/suspicious/noThenProperty: `then` is Joi's conditional API
  then: Joi.string().trim().max(255).allow(null, "").optional(),
  otherwise: Joi.forbidden().messages({
    "any.unknown":
      "value is only accepted for the in_app channel; set the subscriber's email or phone instead",
  }),
});

const phoneSchema = Joi.string().trim().pattern(E164_PHONE_PATTERN).messages({
  "string.pattern.base":
    "Phone must be in E.164 format, for example +14155552671",
});

const channelsSchema = Joi.array()
  .items(
    Joi.object({
      channel: Joi.string()
        .trim()
        .valid(...allowedChannels)
        .required()
        .messages({
          "any.only": "Channel must be one of: email, sms, in_app, in-app",
        }),
      enabled: Joi.boolean().default(true),
      value: channelValueSchema,
    }),
  )
  .unique((a, b) => normalizeChannel(a.channel) === normalizeChannel(b.channel))
  .optional()
  .messages({
    "array.unique": "Each channel can only be listed once",
  });

export const createSubscriberSchema = Joi.object({
  external_id: Joi.string().trim().max(255).optional(),
  externalId: Joi.string().trim().max(255).optional(),
  name: Joi.string().trim().max(255).optional(),
  email: Joi.string()
    .trim()
    .email({ tlds: { allow: false } })
    .max(255)
    .lowercase()
    .optional()
    .messages({
      "string.email": "Please provide a valid email address",
    }),
  phone: phoneSchema.optional(),
  channels: channelsSchema,
});

export const updateSubscriberSchema = Joi.object({
  external_id: Joi.string().trim().max(255).allow(null, "").optional(),
  externalId: Joi.string().trim().max(255).allow(null, "").optional(),
  name: Joi.string().trim().max(255).allow(null, "").optional(),
  email: Joi.string()
    .trim()
    .email({ tlds: { allow: false } })
    .max(255)
    .lowercase()
    .allow(null, "")
    .optional()
    .messages({
      "string.email": "Please provide a valid email address",
    }),
  phone: phoneSchema.allow(null, "").optional(),
  channels: channelsSchema,
})
  .min(1)
  .messages({
    "object.min": "At least one field must be provided to update",
  });

export const updatePreferenceSchema = Joi.object({
  channel: Joi.string()
    .trim()
    .valid(...allowedChannels)
    .required()
    .messages({
      "any.only": "Channel must be one of: email, sms, in_app, in-app",
      "any.required": "Channel is required",
    }),
  enabled: Joi.boolean().required().messages({
    "any.required": "Enabled status (true/false) is required",
  }),
  value: channelValueSchema,
});

export const findSubscriberParamSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    "string.empty": "ID is required",
    "string.guid": "ID must be a valid UUID",
    "any.required": "ID is required",
  }),
});

export const listSubscribersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  channel: Joi.string()
    .trim()
    .valid(...allowedChannels)
    .optional(),
  enabled: Joi.boolean().optional(),
});
