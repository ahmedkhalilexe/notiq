import { ConflictError } from "../../../shared/errors/conflict-error";
import type { DomainEvent } from "../../../shared/events";
import { SubscriberChannelValueNotAllowedError } from "../errors/subscriber-channel-value-not-allowed.error";
import { SubscriberIdentifierMissingError } from "../errors/subscriber-identifier-missing.error";
import { SubscriberPhoneInvalidError } from "../errors/subscriber-phone-invalid.error";
import { SubscriberCreatedEvent } from "../events/subscriber-created.event";
import { SubscriberDeletedEvent } from "../events/subscriber-deleted.event";
import { SubscriberPreferenceUpdatedEvent } from "../events/subscriber-preference-updated.event";
import { SubscriberUpdatedEvent } from "../events/subscriber-updated.event";
import { isValidPhoneNumber } from "../value-objects/phone-number";
import {
  SubscriberChannelPreference,
  type SupportedChannel,
} from "../value-objects/subscriber-channel-preference.vo";

export interface CreateSubscriberParams {
  tenantId: string;
  externalId?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  channels?: SubscriberChannelPreference[];
}

export class Subscriber {
  private _events: DomainEvent[] = [];
  private readonly _channels: Map<
    SupportedChannel,
    SubscriberChannelPreference
  > = new Map();

  public constructor(
    readonly id: string,
    readonly tenantId: string,
    private _externalId: string | null,
    private _name: string | null,
    private _email: string | null,
    private _phone: string | null,
    channels: SubscriberChannelPreference[] = [],
    readonly createdAt: Date,
    private _updatedAt: Date,
    private _deletedAt: Date | null,
  ) {
    for (const ch of channels) {
      this._channels.set(ch.channel, ch);
    }
  }

  public static create(params: CreateSubscriberParams): Subscriber {
    const trimmedExternalId = params.externalId?.trim() || null;
    const trimmedName = params.name?.trim() || null;
    const trimmedEmail = params.email?.trim().toLowerCase() || null;
    const trimmedPhone = params.phone?.trim() || null;

    if (!trimmedExternalId && !trimmedEmail && !trimmedPhone) {
      throw new SubscriberIdentifierMissingError();
    }

    if (trimmedPhone && !isValidPhoneNumber(trimmedPhone)) {
      throw new SubscriberPhoneInvalidError();
    }

    const id = crypto.randomUUID();
    const now = new Date();

    const subscriber = new Subscriber(
      id,
      params.tenantId,
      trimmedExternalId,
      trimmedName,
      trimmedEmail,
      trimmedPhone,
      [],
      now,
      now,
      null,
    );

    for (const ch of params.channels ?? []) {
      subscriber.storePreference(ch.channel, ch.enabled, ch.value);
    }
    subscriber.ensureAddressChannels();

    subscriber._events.push(
      new SubscriberCreatedEvent(subscriber.id, subscriber.tenantId),
    );

    return subscriber;
  }

  public static reconstitute(
    id: string,
    tenantId: string,
    externalId: string | null,
    name: string | null,
    email: string | null,
    phone: string | null,
    channels: SubscriberChannelPreference[] = [],
    createdAt: Date,
    updatedAt: Date,
    deletedAt: Date | null,
  ): Subscriber {
    return new Subscriber(
      id,
      tenantId,
      externalId,
      name,
      email,
      phone,
      channels,
      createdAt,
      updatedAt,
      deletedAt,
    );
  }

  public updateProfile(params: {
    externalId?: string | null;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
  }): void {
    if (this._deletedAt !== null) {
      throw new ConflictError("Cannot update a deleted subscriber");
    }

    const newExternalId =
      params.externalId !== undefined
        ? params.externalId?.trim() || null
        : this._externalId;
    const newName =
      params.name !== undefined ? params.name?.trim() || null : this._name;
    const newEmail =
      params.email !== undefined
        ? params.email?.trim().toLowerCase() || null
        : this._email;
    const newPhone =
      params.phone !== undefined ? params.phone?.trim() || null : this._phone;

    if (!newExternalId && !newEmail && !newPhone) {
      throw new SubscriberIdentifierMissingError();
    }

    if (newPhone && newPhone !== this._phone && !isValidPhoneNumber(newPhone)) {
      throw new SubscriberPhoneInvalidError();
    }

    this._externalId = newExternalId;
    this._name = newName;
    this._email = newEmail;
    this._phone = newPhone;
    this._updatedAt = new Date();

    // A cleared email/phone keeps its channel row, so an opt-out survives;
    // the channel simply has no address until one is set again.
    this.ensureAddressChannels();

    this._events.push(new SubscriberUpdatedEvent(this.id, this.tenantId));
  }

  public setChannelPreference(
    channel: string,
    enabled: boolean,
    value?: string | null,
  ): void {
    if (this._deletedAt !== null) {
      throw new ConflictError(
        "Cannot update preferences for a deleted subscriber",
      );
    }

    const pref = this.storePreference(channel, enabled, value);
    this._updatedAt = new Date();

    this._events.push(
      new SubscriberPreferenceUpdatedEvent(
        this.id,
        this.tenantId,
        pref.channel,
        pref.enabled,
      ),
    );
  }

  /**
   * The email and sms channels have no value of their own: they are delivered
   * to the profile email and phone. Only in_app carries a caller-supplied value.
   */
  private storePreference(
    channel: string,
    enabled: boolean,
    value?: string | null,
  ): SubscriberChannelPreference {
    const requested = SubscriberChannelPreference.create(
      channel,
      enabled,
      value ?? null,
    );

    if (requested.channel !== "in_app") {
      const address = this.addressFor(requested.channel);
      if (requested.value !== null && requested.value !== address) {
        throw new SubscriberChannelValueNotAllowedError(requested.channel);
      }
      const stored = requested.withValue(null);
      this._channels.set(stored.channel, stored);
      return stored;
    }

    const stored =
      value !== undefined
        ? requested
        : requested.withValue(this._channels.get("in_app")?.value ?? null);
    this._channels.set(stored.channel, stored);
    return stored;
  }

  private ensureAddressChannels(): void {
    if (this._email && !this._channels.has("email")) {
      this._channels.set("email", SubscriberChannelPreference.create("email"));
    }
    if (this._phone && !this._channels.has("sms")) {
      this._channels.set("sms", SubscriberChannelPreference.create("sms"));
    }
  }

  private addressFor(channel: SupportedChannel): string | null {
    if (channel === "email") return this._email;
    if (channel === "sms") return this._phone;
    return null;
  }

  private withAddress(
    pref: SubscriberChannelPreference,
  ): SubscriberChannelPreference {
    return pref.channel === "in_app"
      ? pref
      : pref.withValue(this.addressFor(pref.channel));
  }

  public delete(): void {
    if (this._deletedAt !== null) {
      throw new ConflictError("Subscriber already deleted");
    }

    this._deletedAt = new Date();
    this._updatedAt = this._deletedAt;
    this._events.push(
      new SubscriberDeletedEvent(this.id, this.tenantId, this._deletedAt),
    );
  }

  public getChannels(): ReadonlyArray<SubscriberChannelPreference> {
    return Array.from(this._channels.values(), (pref) =>
      this.withAddress(pref),
    );
  }

  public getChannelPreference(
    channel: string,
  ): SubscriberChannelPreference | undefined {
    let normalized = channel.toLowerCase().trim();
    if (normalized === "in-app") normalized = "in_app";
    const pref = this._channels.get(normalized as SupportedChannel);
    return pref ? this.withAddress(pref) : undefined;
  }

  public isChannelEnabled(channel: string): boolean {
    const pref = this.getChannelPreference(channel);
    // If not explicitly defined, default to enabled
    return pref ? pref.enabled : true;
  }

  get externalId(): string | null {
    return this._externalId;
  }

  get name(): string | null {
    return this._name;
  }

  get email(): string | null {
    return this._email;
  }

  get phone(): string | null {
    return this._phone;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  get deletedAt(): Date | null {
    return this._deletedAt;
  }

  get events(): DomainEvent[] {
    return [...this._events];
  }

  public clearEvents(): void {
    this._events = [];
  }
}
