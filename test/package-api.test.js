import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as api from "@testagram/federation";

const expectedExports = [
  "ACTIVITYSTREAMS_PUBLIC",
  "ACTIVITYPUB_CONTENT_TYPE",
  "requireHttpsUrl",
  "buildActor",
  "buildNote",
  "buildExternalVideo",
  "buildCreate",
  "buildAcceptFollow",
  "validateInboundActivity",
  "parseSignatureHeader",
  "parseMessageSignatureInput",
  "getSignatureKeyId",
  "verifyHttpSignature",
  "buildFollow",
  "buildUndo",
  "buildUpdate",
  "buildLike",
  "normalizeMastodonMediaAttachment",
  "normalizeMastodonMediaAttachments",
  "normalizeMastodonPublicTimeline",
  "normalizeHashtags",
  "normalizeAtprotoDid",
  "normalizeAtprotoHandle",
  "parseAtprotoUri",
  "normalizeAtprotoLabel",
  "normalizeAtprotoFeedGenerator",
  "normalizeAtprotoModerationPreferences",
  "buildAnnounce",
  "signHttpRequest",
  "signHttpMessageRequest",
  "buildFederationWebhookEnvelope",
  "validateFederationWebhookEnvelope",
  "deriveFederationWebhookSecret",
  "signFederationWebhook",
  "verifyFederationWebhook",
  "verifyFederationWebhookRequest",
  "FEDERATION_RELAY_VERSION",
  "FEDERATION_RELAY_TTL_MS",
  "FEDERATION_RELAY_MAX_ATTEMPTS",
  "FEDERATION_RELAY_BASE_BACKOFF_MS",
  "FEDERATION_RELAY_MAX_BACKOFF_MS",
  "FEDERATION_RELAY_MAX_RECORDS",
  "FEDERATION_RELAY_MAX_BYTES",
  "buildFederationRelayJob",
  "validateFederationRelayJob",
  "buildFederationRelayAck",
  "validateFederationRelayAck",
  "federationRelayRetryDecision",
  "isFederationRelayJobExpired",
  "claimFederationRelayJob",
  "dispatchOptionalFederationRelay",
  "planFederationRelayCleanup",
  "persistFederationRelayAckAndDelete"
];

test("package root exports the complete documented protocol API", () => {
  assert.deepEqual(Object.keys(api).sort(), [...expectedExports].sort());
});

test("every runtime export has a TypeScript declaration", () => {
  const declarations = readFileSync(new URL("../src/index.d.ts", import.meta.url), "utf8");
  for (const name of expectedExports) {
    assert.ok(declarations.includes(name), `Missing TypeScript declaration for ${name}`);
  }
});

test("package manifest exposes ESM, declarations and the supported Node baseline", () => {
  const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(manifest.type, "module");
  assert.equal(manifest.exports["."], "./src/index.js");
  assert.equal(manifest.types, "./src/index.d.ts");
  assert.match(manifest.engines.node, />=20/);
});
