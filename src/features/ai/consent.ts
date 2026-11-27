import { z } from "zod";
import { AI_DISCLOSURE_VERSION } from "@/providers/ai/activation";

export { AI_DISCLOSURE_VERSION, canActivateOpenRouter } from "@/providers/ai/activation";

const storageKey = "wayfinder:ai-provider-disclosure";

const ConsentRecordSchema = z.strictObject({
  version: z.string().min(1).max(40),
  acceptedAt: z.string().datetime({ offset: true }),
});

export type ConsentStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readAILocalConsent(storage: ConsentStorage) {
  const raw = storage.getItem(storageKey);
  if (!raw) return { status: "missing" as const };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: "invalid" as const };
  }
  const parsed = ConsentRecordSchema.safeParse(value);
  if (!parsed.success) return { status: "invalid" as const };
  return parsed.data.version === AI_DISCLOSURE_VERSION
    ? { status: "accepted" as const, acceptedAt: parsed.data.acceptedAt }
    : { status: "outdated" as const };
}

export function saveAILocalConsent(storage: ConsentStorage, acceptedAt = new Date().toISOString()) {
  const record = ConsentRecordSchema.parse({
    version: AI_DISCLOSURE_VERSION,
    acceptedAt,
  });
  storage.setItem(storageKey, JSON.stringify(record));
}

export function clearAILocalConsent(storage: ConsentStorage) {
  storage.removeItem(storageKey);
}

export function aiActivationRequest(
  useLiveAI: boolean,
  storage: ConsentStorage,
): { useLiveAI: false } | { useLiveAI: true; disclosureVersion: string } {
  if (!useLiveAI) return { useLiveAI: false };
  if (readAILocalConsent(storage).status !== "accepted") {
    throw new Error("Review and acknowledge the current AI disclosure before choosing live AI.");
  }
  return { useLiveAI: true, disclosureVersion: AI_DISCLOSURE_VERSION };
}
