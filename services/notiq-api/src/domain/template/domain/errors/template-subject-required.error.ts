import { ValidationError } from "../../../shared/errors/validation-error";

export class TemplateSubjectRequiredError extends ValidationError {
  constructor() {
    super("Subject is required for email templates");
    this.code = "TEMPLATE_SUBJECT_REQUIRED";
  }
}
