import { encryptFile, decryptFile, VaultError, type ErrorCode } from "./core";

export type CryptoResult = { blob: Blob; name: string; mime?: string };

/** Runs in a Web Worker so the UI stays responsive; falls back to the main thread if workers are unavailable. */
export function runCrypto(
  op: "encrypt" | "decrypt", file: File, password: string,
  opts: { maxBytes?: number; iterations?: number; onProgress?: (done: number, total: number) => void } = {},
): Promise<CryptoResult> {
  return new Promise((resolve, reject) => {
    let worker: Worker | null = null;
    try { worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }); } catch { worker = null; }
    if (!worker) {
      (op === "encrypt"
        ? encryptFile(file, password, { maxBytes: opts.maxBytes, iterations: opts.iterations, onProgress: opts.onProgress }).then((blob) => ({ blob, name: file.name + ".yvlt" }))
        : decryptFile(file, password, { maxBytes: opts.maxBytes, onProgress: opts.onProgress }).then((r) => ({ blob: r.blob, name: r.meta.name, mime: r.meta.type }))
      ).then(resolve, reject);
      return;
    }
    worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === "progress") opts.onProgress?.(m.done, m.total);
      else if (m.type === "done") { worker!.terminate(); resolve({ blob: m.blob, name: m.name, mime: m.mime }); }
      else if (m.type === "error") { worker!.terminate(); reject(new VaultError(m.code as ErrorCode, m.message)); }
    };
    worker.onerror = () => { worker!.terminate(); reject(new VaultError(op === "encrypt" ? "ENCRYPT_FAILED" : "DECRYPT_FAILED", "The browser could not process this file.")); };
    worker.postMessage({ op, file, password, maxBytes: opts.maxBytes, iterations: opts.iterations });
  });
}
