import { ValidationError } from "../../../shared/errors/validation-error";

export class SubscriberPhoneInvalidError extends ValidationError {
  constructor() {
    super("Phone must be in E.164 format, for example +14155552671");
    this.code = "SUBSCRIBER_PHONE_INVALID";
  }
}
