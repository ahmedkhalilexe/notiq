import { ValidationError } from "../../../shared/errors/validation-error";

export class TemplateVariableUnusedError extends ValidationError {
  constructor(key: string) {
    super(
      `Variable "${key}" is not used in the subject or body; add {{${key}}} or remove it`,
    );
    this.code = "TEMPLATE_VARIABLE_UNUSED";
  }
}
