import { ValidationError } from "../../../shared/errors/validation-error";

export class SubscriberChannelValueNotAllowedError extends ValidationError {
  constructor(channel: string) {
    super(
      `The ${channel} channel takes its value from the subscriber's ${
        channel === "sms" ? "phone" : "email"
      }; update that field instead`,
    );
    this.code = "SUBSCRIBER_CHANNEL_VALUE_NOT_ALLOWED";
  }
}
