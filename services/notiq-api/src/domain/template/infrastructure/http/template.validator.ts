import Joi from "joi";
import { VARIABLE_KEY_PATTERN } from "../../domain/value-objects/template-placeholder";

const allowedChannels = ["email", "sms", "in_app", "in-app"];

const subjectSchema = Joi.string().trim().min(2).max(100).messages({
  "string.min": "Template subject must be at least 2 characters",
  "string.max": "Template subject cannot exceed 100 characters",
  "string.empty": "Template subject is required",
  "any.required": "Template subject is required",
});

export const createTemplateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "string.min": "Template name must be at least 2 characters",
    "string.max": "Template name cannot exceed 100 characters",
    "string.empty": "Template name is required",
    "any.required": "Template name is required",
  }),

  channel: Joi.string()
    .trim()
    .valid(...allowedChannels)
    .required()
    .messages({
      "any.only": "Channel must be one of: email, sms, in_app, in-app",
      "string.empty": "Channel is required",
      "any.required": "Channel is required",
    }),

  // Only email has a subject line; sms and in_app may omit it.
  subject: Joi.when("channel", {
    is: "email",
    // biome-ignore lint/suspicious/noThenProperty: `then` is Joi's conditional API
    then: subjectSchema.required(),
    otherwise: subjectSchema.allow(null, "").optional(),
  }),

  body: Joi.string().trim().min(1).required().messages({
    "string.empty": "Template body is required",
    "any.required": "Template body is required",
  }),

  variables: Joi.array()
    .items(
      Joi.object({
        key: Joi.string()
          .trim()
          .max(64)
          .pattern(VARIABLE_KEY_PATTERN)
          .required()
          .messages({
            "string.pattern.base":
              "Variable key may only contain letters, digits and underscores",
            "string.empty": "Variable key cannot be empty",
            "any.required": "Variable key is required",
          }),
        required: Joi.boolean().default(false),
      }),
    )
    .optional(),
});

export const updateTemplateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional().messages({
    "string.min": "Template name must be at least 2 characters",
    "string.max": "Template name cannot exceed 100 characters",
    "string.empty": "Template name cannot be empty",
  }),

  channel: Joi.string()
    .trim()
    .valid(...allowedChannels)
    .optional()
    .messages({
      "any.only": "Channel must be one of: email, sms, in_app, in-app",
      "string.empty": "Channel cannot be empty",
    }),

  // Whether it may be cleared depends on the stored channel, so the entity
  // decides.
  subject: subjectSchema.allow(null, "").optional(),

  body: Joi.string().trim().min(1).optional().messages({
    "string.empty": "Template body cannot be empty",
  }),

  variables: Joi.array()
    .items(
      Joi.object({
        key: Joi.string()
          .trim()
          .max(64)
          .pattern(VARIABLE_KEY_PATTERN)
          .required()
          .messages({
            "string.pattern.base":
              "Variable key may only contain letters, digits and underscores",
            "string.empty": "Variable key cannot be empty",
            "any.required": "Variable key is required",
          }),
        required: Joi.boolean().default(false),
      }),
    )
    .optional(),
})
  .min(1)
  .messages({
    "object.min": "At least one field must be provided to update",
  });

export const findByIdTemplateSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    "string.empty": "ID is required",
    "string.guid": "ID must be a valid UUID",
    "any.required": "ID is required",
  }),
});

export const deleteTemplateSchema = Joi.object({
  id: Joi.string().uuid().required().messages({
    "string.empty": "ID is required",
    "string.guid": "ID must be a valid UUID",
    "any.required": "ID is required",
  }),
});

export const listTemplateSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  channel: Joi.string()
    .trim()
    .valid(...allowedChannels)
    .optional(),
});
