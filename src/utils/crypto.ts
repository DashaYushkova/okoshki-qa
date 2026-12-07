/**
 * The calendars store their secret content scrambled (FNV-1a seeded Mulberry32 XOR stream) and
 * unscramble one entry at a time, only when its day has come. Data-integrity tests use the same
 * routine to prove every entry still decodes, without printing a single word of it.
 */
const fnv = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
const mulberry = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) >>> 0;
};

export function unscramble(app: string, id: string | number, b64: string): unknown {
  const bytes = Buffer.from(b64, 'base64');
  const r = mulberry(fnv(`${app}:${id}`));
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ (r() & 255);
  return JSON.parse(new TextDecoder().decode(out));
}
