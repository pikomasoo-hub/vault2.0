/**
 * YVLT v1 - chunked file encryption built only from Web Crypto primitives.
 *
 * Layout:
 *   header (37 B, authenticated as AAD for every record)
 *     "YVLT" | version u8 | pbkdf2 iterations u32 | chunk size u32 | salt 16 | nonce prefix 8
 *   meta record:  u32 len | AES-256-GCM(JSON {name,type,size,lastModified})   counter 0
 *   data records: u32 len | AES-256-GCM(chunk)                                   counters 1..n
 *
 * Per-record IV = noncePrefix(8) || counter(u32 BE). The AAD is header || finalFlag, so reordering,
 * duplicating, truncating or editing any record (or the header) fails authentication.
 * Key = PBKDF2-HMAC-SHA256(password, random salt, N iterations) -> AES-256-GCM key.
 */
export type ErrorCode = "WRONG_PASSWORD" | "CORRUPTED" | "UNSUPPORTED" | "TOO_LARGE" | "ENCRYPT_FAILED" | "DECRYPT_FAILED";
export class VaultError extends Error {
  constructor(public code: ErrorCode, message: string) { super(message); this.name = "VaultError"; }
}

const MAGIC = [0x59, 0x56, 0x4c, 0x54]; // "YVLT"
const VERSION = 1;
const SALT_LEN = 16, PREFIX_LEN = 8, TAG_LEN = 16;
const HEADER_LEN = 4 + 1 + 4 + 4 + SALT_LEN + PREFIX_LEN;
export const DEFAULT_ITERATIONS = 600_000;
export const DEFAULT_CHUNK = 1 << 20; // 1 MiB
const MIN_ITER = 100_000, MAX_ITER = 5_000_000, MAX_CHUNK = 16 << 20, MAX_META = 64 << 10;

export type Progress = (done: number, total: number) => void;
export type FileMeta = { name: string; type: string; size: number; lastModified: number };
type Opts = { onProgress?: Progress; iterations?: number; chunkSize?: number; maxBytes?: number };

const enc = new TextEncoder(), dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

async function deriveKey(password: string, salt: Uint8Array, iterations: number) {
  const base = await subtle().importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
function iv(prefix: Uint8Array, counter: number) {
  const out = new Uint8Array(12); out.set(prefix); new DataView(out.buffer).setUint32(8, counter, false); return out;
}
function aad(header: Uint8Array, final: boolean) {
  const out = new Uint8Array(header.length + 1); out.set(header); out[header.length] = final ? 1 : 0; return out;
}
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, false); return b; };
const readU32 = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, 4).getUint32(0, false);
const slice = async (b: Blob, s: number, e: number) => new Uint8Array(await b.slice(s, e).arrayBuffer());

export async function encryptFile(file: File | Blob, password: string, opts: Opts = {}): Promise<Blob> {
  if (!password) throw new VaultError("ENCRYPT_FAILED", "A password is required.");
  if (opts.maxBytes && file.size > opts.maxBytes) throw new VaultError("TOO_LARGE", "This file is larger than your plan allows.");
  const iterations = opts.iterations ?? DEFAULT_ITERATIONS;
  const chunk = opts.chunkSize ?? DEFAULT_CHUNK;
  try {
    const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
    const prefix = crypto.getRandomValues(new Uint8Array(PREFIX_LEN));
    const header = new Uint8Array(HEADER_LEN);
    header.set(MAGIC, 0); header[4] = VERSION;
    header.set(u32(iterations), 5); header.set(u32(chunk), 9); header.set(salt, 13); header.set(prefix, 13 + SALT_LEN);
    const key = await deriveKey(password, salt, iterations);

    const meta: FileMeta = {
      name: (file as File).name ?? "file", type: file.type || "application/octet-stream",
      size: file.size, lastModified: (file as File).lastModified ?? 0,
    };
    const parts: BlobPart[] = [header];
    const metaCt = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: iv(prefix, 0), additionalData: aad(header, false) }, key, enc.encode(JSON.stringify(meta))));
    parts.push(u32(metaCt.length), metaCt);

    const total = Math.max(1, Math.ceil(file.size / chunk));
    for (let i = 0; i < total; i++) {
      const plain = await slice(file, i * chunk, Math.min(file.size, (i + 1) * chunk));
      const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: iv(prefix, i + 1), additionalData: aad(header, i === total - 1) }, key, plain));
      parts.push(u32(ct.length), ct);
      opts.onProgress?.(i + 1, total);
    }
    return new Blob(parts, { type: "application/octet-stream" });
  } catch (e) {
    if (e instanceof VaultError) throw e;
    throw new VaultError("ENCRYPT_FAILED", "Encryption failed. Try again, or use a smaller file.");
  }
}

export async function decryptFile(blob: Blob, password: string, opts: Opts = {}): Promise<{ blob: Blob; meta: FileMeta }> {
  if (blob.size < HEADER_LEN + 4 + TAG_LEN) throw new VaultError("UNSUPPORTED", "This is not a valid encrypted file.");
  const header = await slice(blob, 0, HEADER_LEN);
  if (!MAGIC.every((v, i) => header[i] === v)) throw new VaultError("UNSUPPORTED", "This file wasn't encrypted with this service.");
  if (header[4] !== VERSION) throw new VaultError("UNSUPPORTED", `Unsupported encrypted file version (${header[4]}).`);
  const iterations = readU32(header.subarray(5)), chunk = readU32(header.subarray(9));
  if (iterations < MIN_ITER || iterations > MAX_ITER || chunk < 1 || chunk > MAX_CHUNK) throw new VaultError("CORRUPTED", "The file header is damaged.");
  const salt = header.subarray(13, 13 + SALT_LEN), prefix = header.subarray(13 + SALT_LEN, HEADER_LEN);

  let key: CryptoKey;
  try { key = await deriveKey(password, salt, iterations); } catch { throw new VaultError("DECRYPT_FAILED", "Decryption failed."); }

  let off = HEADER_LEN;
  const metaLen = readU32(await slice(blob, off, off + 4)); off += 4;
  if (metaLen < TAG_LEN || metaLen > MAX_META + TAG_LEN || off + metaLen > blob.size) throw new VaultError("CORRUPTED", "The file is damaged or incomplete.");
  let meta: FileMeta;
  try {
    const pt = await subtle().decrypt({ name: "AES-GCM", iv: iv(prefix, 0), additionalData: aad(header, false) }, key, await slice(blob, off, off + metaLen));
    meta = JSON.parse(dec.decode(pt));
  } catch {
    // Wrong password and a tampered header are indistinguishable by design.
    throw new VaultError("WRONG_PASSWORD", "Incorrect password (or the file header was modified).");
  }
  off += metaLen;
  if (opts.maxBytes && meta.size > opts.maxBytes) throw new VaultError("TOO_LARGE", "This file is larger than your plan allows.");

  const parts: BlobPart[] = [];
  let counter = 1, written = 0;
  const expected = Math.max(1, Math.ceil(meta.size / chunk));
  while (off < blob.size) {
    if (off + 4 > blob.size) throw new VaultError("CORRUPTED", "The file is damaged or incomplete.");
    const len = readU32(await slice(blob, off, off + 4)); off += 4;
    if (len < TAG_LEN || len > chunk + TAG_LEN || off + len > blob.size) throw new VaultError("CORRUPTED", "The file is damaged or incomplete.");
    const final = off + len === blob.size;
    try {
      const pt = new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: iv(prefix, counter), additionalData: aad(header, final) }, key, await slice(blob, off, off + len)));
      written += pt.length; parts.push(pt);
    } catch {
      throw new VaultError("CORRUPTED", "The file is corrupted, truncated or has been modified.");
    }
    off += len;
    opts.onProgress?.(counter, expected);
    counter++;
  }
  if (counter - 1 !== expected || written !== meta.size) throw new VaultError("CORRUPTED", "The file is corrupted, truncated or has been modified.");
  return { blob: new Blob(parts, { type: meta.type || "application/octet-stream" }), meta };
}

/** Uniformly random password from an unambiguous alphabet (rejection sampling, no modulo bias). */
export function generatePassword(length = 24): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_!@#$%^&*";
  const limit = 256 - (256 % alphabet.length);
  let out = "";
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out += alphabet[b % alphabet.length];
    }
  }
  return out;
}
