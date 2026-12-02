import { encryptFile, decryptFile, generatePassword, VaultError } from "../src/lib/crypto/core";
let fails = 0;
const ok = (n: string, c: boolean) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) fails++; };
const expectErr = async (n: string, code: string, f: () => Promise<unknown>) => {
  try { await f(); ok(n, false); } catch (e) { ok(n + ` -> ${(e as VaultError).code}`, (e as VaultError).code === code); }
};
const mk = (n: number) => { const a = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(a.subarray(i, Math.min(n, i + 65536))); return a; };
const F = (d: Uint8Array, name = "a.bin") => new File([d], name, { type: "application/x-test" });
const IT = { iterations: 100_000, chunkSize: 1024 };

const data = mk(5000), pw = generatePassword();
const encBlob = await encryptFile(F(data, "photo.png"), pw, IT);
const r = await decryptFile(encBlob, pw);
ok("roundtrip bytes", Buffer.compare(Buffer.from(await r.blob.arrayBuffer()), Buffer.from(data)) === 0);
ok("filename+mime preserved", r.meta.name === "photo.png" && r.meta.type === "application/x-test");
const e0 = await encryptFile(F(new Uint8Array(0), "empty"), pw, IT);
ok("empty file roundtrip", (await decryptFile(e0, pw)).blob.size === 0);
const exact = await encryptFile(F(mk(2048)), pw, IT);
ok("exact chunk multiple", (await decryptFile(exact, pw)).blob.size === 2048);
ok("unique ciphertext per run", Buffer.compare(Buffer.from(await encBlob.arrayBuffer()), Buffer.from(await (await encryptFile(F(data), pw, IT)).arrayBuffer())) !== 0);
await expectErr("wrong password", "WRONG_PASSWORD", () => decryptFile(encBlob, pw + "x"));

const raw = new Uint8Array(await encBlob.arrayBuffer());
const flip = (i: number) => { const c = raw.slice(); c[i] ^= 1; return new Blob([c]); };
await expectErr("flip body byte", "CORRUPTED", () => decryptFile(flip(raw.length - 40), pw));
await expectErr("flip header byte", "WRONG_PASSWORD", () => decryptFile(flip(20), pw));
await expectErr("truncate at chunk boundary", "CORRUPTED", async () => {
  const len = 37 + 4 + new DataView(raw.buffer).getUint32(37, false); // header+meta
  const first = new DataView(raw.buffer).getUint32(len, false);
  return decryptFile(new Blob([raw.slice(0, len + 4 + first)]), pw);
});
await expectErr("cut last bytes", "CORRUPTED", () => decryptFile(new Blob([raw.slice(0, raw.length - 5)]), pw));
await expectErr("not our format", "UNSUPPORTED", () => decryptFile(new Blob([mk(500)]), pw));
await expectErr("too large", "TOO_LARGE", () => encryptFile(F(data), pw, { ...IT, maxBytes: 10 }));
ok("password generator length/uniqueness", generatePassword().length === 24 && generatePassword() !== generatePassword());
process.exit(fails ? 1 : 0);
