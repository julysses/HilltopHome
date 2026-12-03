const junkWords = /^(?:asdf(?:ghjkl)?|qwer(?:ty(?:uiop)?)?|zxcv(?:bnm)?|qazwsx|abc(?:defg)?|xyzz+y*)[0-9]*$/i;

export function isJunkWord(value: string): boolean {
  const word = value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return word.length >= 4 && (junkWords.test(word) || /^(.)\1{3,}$/u.test(word) || /^(.{2,4})\1{3,}$/u.test(word));
}

export function hasJunkWords(value: string): boolean {
  return (value.match(/[\p{L}\p{N}]+/gu) ?? []).some(isJunkWord);
}

type SellerContact = {
  first_name?: unknown;
  last_name?: unknown;
  phone?: unknown;
  email?: unknown;
};

export function validateSellerContact(values: SellerContact, emailRequired: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  const namePart = /^\p{L}[\p{L}\p{M}]*(?:[’'·-]\p{L}[\p{L}\p{M}]*)*\.?$/u;
  const validName = (name: string) => name.split(/[ \t]+/).every(part => namePart.test(part)) && !hasJunkWords(name);
  const first = typeof values.first_name === "string" ? values.first_name.trim().normalize("NFC") : "";
  const last = typeof values.last_name === "string" ? values.last_name.trim().normalize("NFC") : "";
  if (!first || first.length > 120 || !validName(first)) {
    errors.first_name = "Enter your name using letters and standard name punctuation.";
  }
  if ((values.last_name != null && typeof values.last_name !== "string") ||
      (last && (last.length > 100 || !validName(last)))) {
    errors.last_name = "Enter a valid last name.";
  }

  const phone = typeof values.phone === "string" ? values.phone.trim() : "";
  const digits = phone.replace(/\D/g, "").slice(-10);
  if (!/^\+?[0-9() .-]+$/.test(phone) || !/^1?[2-9]\d{2}[2-9]\d{6}$/.test(phone.replace(/\D/g, "")) ||
      isJunkWord(digits)) {
    errors.phone = "Enter a valid 10-digit US phone number.";
  }

  const email = typeof values.email === "string" ? values.email.trim().toLowerCase() : "";
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const emailPattern = /^[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_\x60{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i;
  const reservedDomain = /(?:^|\.)(?:example\.(?:com|net|org)|localhost|invalid|test|example|local)$/i;
  if ((values.email != null && typeof values.email !== "string") ||
      ((emailRequired || email) && (email.length > 254 || local.length > 64 || !emailPattern.test(email) ||
        reservedDomain.test(domain) || isJunkWord(local.split("+", 1)[0])))) {
    errors.email = "Enter a valid email address where we can reach you.";
  }
  return errors;
}
