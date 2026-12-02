/// <reference lib="webworker" />
import { encryptFile, decryptFile, VaultError } from "./core";

type Req = { op: "encrypt" | "decrypt"; file: File; password: string; maxBytes?: number; iterations?: number };

self.onmessage = async (ev: MessageEvent<Req>) => {
  const { op, file, password, maxBytes, iterations } = ev.data;
  const onProgress = (done: number, total: number) => (self as unknown as Worker).postMessage({ type: "progress", done, total });
  try {
    if (op === "encrypt") {
      const blob = await encryptFile(file, password, { onProgress, maxBytes, iterations });
      (self as unknown as Worker).postMessage({ type: "done", blob, name: file.name + ".yvlt" });
    } else {
      const { blob, meta } = await decryptFile(file, password, { onProgress, maxBytes });
      (self as unknown as Worker).postMessage({ type: "done", blob, name: meta.name, mime: meta.type });
    }
  } catch (e) {
    const err = e instanceof VaultError ? e : new VaultError(op === "encrypt" ? "ENCRYPT_FAILED" : "DECRYPT_FAILED", "Something went wrong.");
    (self as unknown as Worker).postMessage({ type: "error", code: err.code, message: err.message });
  }
};
