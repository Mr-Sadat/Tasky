/**
 * A personal letter that only one specific profile can open.
 *
 * The letter is stored encrypted (AES-GCM). Its key is derived (PBKDF2-SHA256)
 * from the profile's normalized name, Jalali birth date and gender, so the
 * public repository holds neither the letter nor the details that open it.
 * A wrong profile simply fails GCM authentication: there is nothing to compare.
 * (Honest limit: birth dates are a small space, so this keeps casual readers
 * out; it is not meant to stop a determined guesser.)
 */
import { Gender, JalaliDate } from './models';
import { LETTER_BLOB } from './letter.data';

export interface LetterContent {
  /** Profile entry label, e.g. «نامه‌ی …». */
  label: string;
  envelopeTitle: string;
  envelopeSub: string;
  salutation: string;
  paras: string[];
  /** Index of the paragraph shown emphasized. */
  highlight: number;
  closingSign: string;
  signature: string;
  closingTitle: string;
  closingLine: string;
  closingScript: string;
  reread: string;
}

export interface SealedLetter {
  iv: string;
  ct: string;
}

const SALT = 'tasky-letter-v1';
const ITERATIONS = 150_000;

/** Same person, typed a little differently: Arabic/Persian letters, ZWNJ, spaces, diacritics, case. */
export function normalizeName(s: string): string {
  return s
    .normalize('NFC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[‌‍‎‏ـ\s]/g, '')
    .toLowerCase();
}

export function letterSeed(name: string, birth: JalaliDate, gender: Gender): string {
  return `${normalizeName(name)}|${birth.jy}-${birth.jm}-${birth.jd}|${gender}`;
}

const subtle = () => globalThis.crypto.subtle;

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((x) => parseInt(x, 16)));
const toB64 = (b: Uint8Array) => {
  let s = '';
  b.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function deriveKeyHex(seed: string): Promise<string> {
  const base = await subtle().importKey('raw', new TextEncoder().encode(seed), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle().deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(SALT), iterations: ITERATIONS },
    base,
    256,
  );
  return toHex(new Uint8Array(bits));
}

async function aesKey(hex: string): Promise<CryptoKey> {
  return subtle().importKey('raw', fromHex(hex), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function sealLetter(content: LetterContent, keyHex: string): Promise<SealedLetter> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, await aesKey(keyHex), new TextEncoder().encode(JSON.stringify(content)));
  return { iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
}

export async function openLetter(keyHex: string, blob: SealedLetter = LETTER_BLOB): Promise<LetterContent | null> {
  if (!blob?.ct || !globalThis.crypto?.subtle) return null;
  try {
    const plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) }, await aesKey(keyHex), fromB64(blob.ct));
    return JSON.parse(new TextDecoder().decode(plain)) as LetterContent;
  } catch {
    return null;
  }
}

/** Tries the profile's details; returns the key and letter when they open it. */
export async function tryUnlock(
  name: string,
  birth: JalaliDate | undefined,
  gender: Gender | null | undefined,
  blob: SealedLetter = LETTER_BLOB,
): Promise<{ key: string; letter: LetterContent } | null> {
  if (!name.trim() || !birth || !gender || !blob?.ct || !globalThis.crypto?.subtle) return null;
  try {
    const key = await deriveKeyHex(letterSeed(name, birth, gender));
    const letter = await openLetter(key, blob);
    return letter ? { key, letter } : null;
  } catch {
    return null;
  }
}

/** Binary payloads (e.g. the letter's music): 12-byte IV followed by the AES-GCM ciphertext. */
export async function sealBinary(data: Uint8Array, keyHex: string): Promise<Uint8Array> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, await aesKey(keyHex), data as unknown as BufferSource));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv, 0);
  out.set(ct, 12);
  return out;
}

export async function openBinary(keyHex: string, sealed: ArrayBuffer): Promise<ArrayBuffer | null> {
  try {
    const b = new Uint8Array(sealed);
    return await subtle().decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await aesKey(keyHex), b.slice(12));
  } catch {
    return null;
  }
}
