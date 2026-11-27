export const AI_DISCLOSURE_VERSION = "2026-11-v1";

export function canActivateOpenRouter(input: {
  explicitlyEnabled: boolean;
  disclosureVersion: string | null;
  downstreamPolicyReviewed: boolean;
  serverKeyAvailable: boolean;
  featureEnabled: boolean;
}) {
  return (
    input.explicitlyEnabled &&
    input.disclosureVersion === AI_DISCLOSURE_VERSION &&
    input.downstreamPolicyReviewed &&
    input.serverKeyAvailable &&
    input.featureEnabled
  );
}
