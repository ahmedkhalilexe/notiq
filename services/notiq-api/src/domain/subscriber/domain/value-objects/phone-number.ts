// E.164: "+", country code, subscriber number; 8 to 15 digits in total.
// SMS providers require this form, so nothing looser is stored.
export const E164_PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

export function isValidPhoneNumber(value: string): boolean {
  return E164_PHONE_PATTERN.test(value);
}
