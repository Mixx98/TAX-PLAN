// Established Web Crypto primitives; passwords are never persisted.
const encoder = new TextEncoder();
function b64(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join(""));
}
function bytes(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encryptBackup(text: string, password: string) {
  if (password.length < 12) throw new Error("비밀번호는 12자 이상 입력하세요.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await derive(password, salt),
    encoder.encode(text),
  );
  return JSON.stringify({
    format: "TAX-PLAN-ENCRYPTED",
    version: 1,
    salt: b64(salt),
    iv: b64(iv),
    cipher: b64(new Uint8Array(cipher)),
  });
}
export async function decryptBackup(text: string, password: string) {
  const data = JSON.parse(text);
  if (
    data.format !== "TAX-PLAN-ENCRYPTED" ||
    data.version !== 1 ||
    typeof data.cipher !== "string" ||
    typeof data.salt !== "string" ||
    typeof data.iv !== "string"
  )
    throw new Error("지원하지 않는 암호화 백업입니다.");
  const salt = bytes(data.salt);
  const iv = bytes(data.iv);
  if (salt.length !== 16 || iv.length !== 12)
    throw new Error("백업 형식이 올바르지 않습니다.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        await derive(password, salt),
        bytes(data.cipher),
      ),
    );
  } catch {
    throw new Error("비밀번호가 다르거나 백업 파일이 손상되었습니다.");
  }
}
