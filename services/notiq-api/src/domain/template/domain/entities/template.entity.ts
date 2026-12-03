import { ConflictError } from "../../../shared/errors/conflict-error";
import type { DomainEvent } from "../../../shared/events";
import { TemplateNameInvalidError } from "../errors/template-name-invalid.error";
import { TemplateSubjectInvalidError } from "../errors/template-subject-invalid.error";
import { TemplateSubjectRequiredError } from "../errors/template-subject-required.error";
import { TemplateVariableExistsError } from "../errors/template-variable-duplicate.error";
import { TemplateVariableUnusedError } from "../errors/template-variable-unused.error";
import { TemplateCreatedEvent } from "../events/template-created.event";
import { TemplateDeletedEvent } from "../events/template-deleted.event";
import { TemplateUpdatedEvent } from "../events/template-updated.event";
import type { TemplateBody } from "../value-objects/template-body.vo";
import type { TemplateChannel } from "../value-objects/template-channel.vo";
import { extractPlaceholders } from "../value-objects/template-placeholder";
import { TemplateVariable } from "../value-objects/template-variable.vo";

export class Template {
  private _events: DomainEvent[] = [];

  public constructor(
    readonly id: string,
    readonly tenantId: string,
    private _name: string,
    private _channel: TemplateChannel,
    private _subject: string | null,
    private _body: TemplateBody,
    private variables: TemplateVariable[] = [],
    readonly createdAt: Date,
    private _deletedAt: Date | null,
  ) {}

  public static create(
    tenantId: string,
    name: string,
    channel: TemplateChannel,
    subject: string | null | undefined,
    body: TemplateBody,
    declaredVariables?: TemplateVariable[],
  ) {
    const trimmedName = Template.normalizeName(name);
    const trimmedSubject = Template.normalizeSubject(subject, channel);
    const variables = Template.resolveVariables(
      trimmedSubject,
      body,
      declaredVariables,
      [],
    );

    Template.assertUniqueVariableKeys(variables);

    const id = crypto.randomUUID();

    const template = new Template(
      id,
      tenantId,
      trimmedName,
      channel,
      trimmedSubject,
      body,
      variables,
      new Date(),
      null,
    );

    template._events.push(new TemplateCreatedEvent(template.id));

    return template;
  }

  public static reconstitute(
    id: string,
    tenantId: string,
    name: string,
    channel: TemplateChannel,
    subject: string | null,
    body: TemplateBody,
    variables: TemplateVariable[] = [],
    createdAt: Date,
    deletedAt: Date | null,
  ) {
    return new Template(
      id,
      tenantId,
      name,
      channel,
      subject,
      body,
      variables,
      createdAt,
      deletedAt,
    );
  }

  public update(params: {
    name?: string;
    channel?: TemplateChannel;
    subject?: string | null;
    body?: TemplateBody;
    variables?: TemplateVariable[];
  }): void {
    if (this._deletedAt != null) {
      throw new ConflictError("Cannot update a deleted template");
    }

    // Work everything out first so a rejected update changes nothing.
    const name =
      params.name !== undefined
        ? Template.normalizeName(params.name)
        : this._name;
    const channel = params.channel ?? this._channel;
    const subject = Template.normalizeSubject(
      params.subject !== undefined ? params.subject : this._subject,
      channel,
    );
    const body = params.body ?? this._body;

    const textChanged =
      subject !== this._subject || body.value !== this._body.value;
    const variables =
      textChanged || params.variables !== undefined
        ? Template.resolveVariables(
            subject,
            body,
            params.variables,
            this.variables,
          )
        : this.variables;

    this._name = name;
    this._channel = channel;
    this._subject = subject;
    this._body = body;
    this.variables = variables;

    this._events.push(new TemplateUpdatedEvent(this.id));
  }

  public delete(): void {
    if (this.deletedAt != null) {
      throw new ConflictError("template already deleted");
    }

    this._deletedAt = new Date();

    this._events.push(new TemplateDeletedEvent(this.id, this._deletedAt));
  }

  private static normalizeName(name: string): string {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      throw new TemplateNameInvalidError();
    }
    return trimmed;
  }

  /** Only email has a subject line to fill; elsewhere it is optional. */
  private static normalizeSubject(
    subject: string | null | undefined,
    channel: TemplateChannel,
  ): string | null {
    const trimmed = subject?.trim() || null;
    if (trimmed === null) {
      if (channel.value === "email") {
        throw new TemplateSubjectRequiredError();
      }
      return null;
    }
    if (trimmed.length < 2 || trimmed.length > 100) {
      throw new TemplateSubjectInvalidError();
    }
    return trimmed;
  }

  /**
   * The placeholders in the subject and body are the variables. Declaring a
   * variable only says whether it is required; a flag that was set before is
   * kept for as long as its placeholder is still there.
   */
  private static resolveVariables(
    subject: string | null,
    body: TemplateBody,
    declared: TemplateVariable[] | undefined,
    current: ReadonlyArray<TemplateVariable>,
  ): TemplateVariable[] {
    const keys = extractPlaceholders(`${subject ?? ""}\n${body.value}`);

    const declaredFlags = new Map<string, boolean>();
    for (const v of declared ?? []) {
      if (declaredFlags.has(v.key)) {
        throw new TemplateVariableExistsError();
      }
      if (!keys.includes(v.key)) {
        throw new TemplateVariableUnusedError(v.key);
      }
      declaredFlags.set(v.key, v.required);
    }

    const currentFlags = new Map(current.map((v) => [v.key, v.required]));

    return keys.map((key) =>
      TemplateVariable.create(
        key,
        declaredFlags.get(key) ?? currentFlags.get(key) ?? false,
      ),
    );
  }

  getVariables(): ReadonlyArray<TemplateVariable> {
    return this.variables;
  }

  get name(): string {
    return this._name;
  }

  get channel(): TemplateChannel {
    return this._channel;
  }

  get subject(): string | null {
    return this._subject;
  }

  get body(): TemplateBody {
    return this._body;
  }

  get events(): DomainEvent[] {
    return [...this._events];
  }

  get deletedAt(): Date | null {
    return this._deletedAt;
  }

  public clearEvents() {
    this._events = [];
  }
}
