/** ISO 13616 IBAN check: country code, length and the mod-97 checksum. */
const IBAN_LENGTH: Record<string, number> = { GE: 22, BE: 16, DE: 22, GB: 22, FR: 27 };

export function isValidIban(raw: string): boolean {
  const iban = raw.replace(/\s+/g, '').toUpperCase();
  const cc = iban.slice(0, 2);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false;
  if (IBAN_LENGTH[cc] && iban.length !== IBAN_LENGTH[cc]) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  const digits = moved.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

/** TRON (TRC-20) address: Base58, 34 characters, starts with T. */
export function isTronAddress(a: string): boolean {
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a);
}

/** SWIFT/BIC: 8 or 11 characters. */
export function isBic(b: string): boolean {
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(b);
}
