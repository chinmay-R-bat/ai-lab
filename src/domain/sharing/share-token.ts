import { createHash, randomBytes } from "node:crypto";

const tokenPattern = /^wf_[A-Za-z0-9_-]{43}$/;

export function createShareToken() {
  return `wf_${randomBytes(32).toString("base64url")}`;
}

export function isCloudShareToken(value: string) {
  return tokenPattern.test(value);
}

export function hashShareToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
