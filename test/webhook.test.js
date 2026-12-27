import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFederationWebhookEnvelope,
  deriveFederationWebhookSecret,
  signFederationWebhook,
  validateFederationWebhookEnvelope,
  verifyFederationWebhook,
  verifyFederationWebhookRequest
} from "../src/index.js";

const rootSecret = "blueski-root-secret-for-tests-only-0123456789";
const eventId = "evt_0123456789abcdef0123456789abcdef";
const now = Date.UTC(2026, 11, 27, 9, 0, 0);
const timestamp = Math.floor(now / 1000);

function sampleEnvelope() {
  return buildFederationWebhookEnvelope({
    id: eventId,
    producer: "main",
    type: "federation.activity.accepted",
    createdAt: new Date(now).toISOString(),
    data: {
      activity_id: "https://mastodon.social/activities/123",
      actor_id: "https://mastodon.social/@alice",
      recipient_count: 3,
      trace_id: "trace_123"
    }
  });
}

test("builds a bounded versioned envelope with public references only", () => {
  const envelope = sampleEnvelope();
  assert.equal(envelope.version, 1);
  assert.equal(envelope.producer, "main");
  assert.equal(envelope.type, "federation.activity.accepted");
  assert.equal(envelope.data.actor_id, "https://mastodon.social/@alice");
  assert.throws(() => validateFederationWebhookEnvelope({ ...envelope, email: "member@example.com" }), /Unexpected/);
  assert.throws(() => validateFederationWebhookEnvelope({ ...envelope, data: { ...envelope.data, post_text: "private text" } }), /Unsupported/);
  assert.throws(() => validateFederationWebhookEnvelope({ ...envelope, data: { ...envelope.data, access_token: "Bearer abc" } }), /Unsupported/);
  assert.throws(() => validateFederationWebhookEnvelope({ ...envelope, version: 2 }), /version/);
});

test("derives isolated consumer keys with HKDF domain separation", async () => {
  const one = await deriveFederationWebhookSecret({ rootSecret, consumerId: "actions-rank" });
  const two = await deriveFederationWebhookSecret({ rootSecret, consumerId: "data-centre" });
  const again = await deriveFederationWebhookSecret({ rootSecret, consumerId: "actions-rank" });
  assert.match(one, /^[a-f0-9]{64}$/);
  assert.notEqual(one, two);
  assert.equal(one, again);
  await assert.rejects(() => deriveFederationWebhookSecret({ rootSecret: "short", consumerId: "actions-rank" }), /root secret/);
});

test("signs exact raw bytes and verifies the timestamped HMAC", async () => {
  const secret = await deriveFederationWebhookSecret({ rootSecret, consumerId: "actions-rank" });
  const body = new TextEncoder().encode(JSON.stringify(sampleEnvelope()));
  const signed = await signFederationWebhook({ bodyBytes: body, secret, eventId, timestamp });
  assert.equal(signed.timestamp, String(timestamp));
  assert.equal(signed.eventId, eventId);
  assert.match(signed.signature, /^v1=[a-f0-9]{64}$/);
  const valid = await verifyFederationWebhook({
    bodyBytes: body, secret, eventId, timestamp: signed.timestamp, signature: signed.signature, now
  });
  assert.deepEqual(valid, { valid: true, reason: "ok" });
});

test("rejects body tampering, wrong consumer keys and stale timestamps", async () => {
  const secret = await deriveFederationWebhookSecret({ rootSecret, consumerId: "actions-rank" });
  const otherSecret = await deriveFederationWebhookSecret({ rootSecret, consumerId: "federation" });
  const body = new TextEncoder().encode(JSON.stringify(sampleEnvelope()));
  const signed = await signFederationWebhook({ bodyBytes: body, secret, eventId, timestamp });
  const changed = new TextEncoder().encode(JSON.stringify({ ...sampleEnvelope(), data: { activity_id: "https://evil.example/a" } }));
  assert.equal((await verifyFederationWebhook({ bodyBytes: changed, secret, eventId, timestamp, signature: signed.signature, now })).reason, "signature_mismatch");
  assert.equal((await verifyFederationWebhook({ bodyBytes: body, secret: otherSecret, eventId, timestamp, signature: signed.signature, now })).reason, "signature_mismatch");
  assert.equal((await verifyFederationWebhook({ bodyBytes: body, secret, eventId, timestamp, signature: signed.signature, now: now + 600000 })).reason, "stale_timestamp");
  assert.equal((await verifyFederationWebhook({ bodyBytes: body, secret, eventId, timestamp, signature: signed.signature, now, toleranceSeconds: 301 })).reason, "invalid_input");
});

test("verifies a complete request and binds the signed event ID to the envelope", async () => {
  const secret = await deriveFederationWebhookSecret({ rootSecret, consumerId: "actions-rank" });
  const body = new TextEncoder().encode(JSON.stringify(sampleEnvelope()));
  const signed = await signFederationWebhook({ bodyBytes: body, secret, eventId, timestamp });
  const headers = new Headers({
    "X-Blueski-Event-Id": signed.eventId,
    "X-Blueski-Webhook-Timestamp": signed.timestamp,
    "X-Blueski-Webhook-Signature": signed.signature
  });
  const result = await verifyFederationWebhookRequest({ bodyBytes: body, secret, headers, now });
  assert.equal(result.valid, true);
  assert.equal(result.envelope.id, eventId);
  headers.set("X-Blueski-Event-Id", "evt_ffffffffffffffffffffffffffffffff");
  assert.equal((await verifyFederationWebhookRequest({ bodyBytes: body, secret, headers, now })).reason, "event_id_mismatch");
});

test("rejects malformed identifiers, signatures and oversized webhook bodies", async () => {
  const secret = await deriveFederationWebhookSecret({ rootSecret, consumerId: "actions-rank" });
  const body = new Uint8Array(16 * 1024 + 1);
  await assert.rejects(() => signFederationWebhook({ bodyBytes: body, secret, eventId, timestamp }), /too large/);
  assert.equal((await verifyFederationWebhook({ bodyBytes: new Uint8Array(), secret, eventId: "wrong", timestamp, signature: "v1=bad", now })).reason, "invalid_headers");
  assert.equal((await verifyFederationWebhook({ bodyBytes: new Uint8Array(), secret, eventId, timestamp, signature: "v1=bad", now })).reason, "invalid_signature");
});
