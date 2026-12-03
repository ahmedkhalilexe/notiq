import { TemplateBodyInvalidError } from "../errors/template-body-invalid.error";
import {
  extractPlaceholders,
  renderPlaceholders,
} from "./template-placeholder";

export class TemplateBody {
  private constructor(public readonly value: string) {}

  static create(value: string): TemplateBody {
    if (value.trim().length === 0) {
      throw new TemplateBodyInvalidError();
    }
    return new TemplateBody(value);
  }

  extractVariables(): string[] {
    return extractPlaceholders(this.value);
  }

  render(variables: Record<string, string>): string {
    return renderPlaceholders(this.value, variables);
  }
}
