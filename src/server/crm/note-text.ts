import { check } from "./mutations.ts";

export function noteText(body: string) {
  check(body?.trim() && body.length <= 2000);
  const value = body.normalize("NFKC").replace(/[\u200b-\u200f\ufeff]/g, "");
  check(
    !/(?:\d[ -]?){13,}|\b(?:password|passcode|cvv|cvc|iban|ssn|routing number|account number|card number|pin code|security code|access code|door code|gate code|keypad code|alarm code|lockbox code)\b|\b(?:pin|code|keypad|gate|lockbox|alarm)\W*(?:is\W*)?\d{3,}/i.test(
      value,
    ),
    "Remove passwords, access codes and payment details before saving.",
  );
  return body.trim();
}
