import test from "node:test";
import assert from "node:assert/strict";
import {
  FEDERATION_RELAY_TTL_MS, FEDERATION_RELAY_MAX_ATTEMPTS,
  buildFederationRelayJob, buildFederationRelayAck, validateFederationRelayJob,
  federationRelayRetryDecision, planFederationRelayCleanup, persistFederationRelayAckAndDelete, claimFederationRelayJob, isFederationRelayJobExpired, dispatchOptionalFederationRelay
} from "../src/relay.js";

const now = Date.now() - 60_000;
const iso = n => new Date(n).toISOString();
function job(overrides = {}) {
  return buildFederationRelayJob({ id:"relay_01", deliveryId:"delivery_01", activityId:"https://api.blueski.top/ap/activities/1",
    idempotencyKey:"delivery_01", createdAt:iso(now), ...overrides });
}

test("relay job is metadata-only and has a strict 15-minute TTL", () => {
  const value = job();
  assert.equal(new Date(value.expires_at).getTime() - now, FEDERATION_RELAY_TTL_MS);
  assert.throws(() => validateFederationRelayJob({ ...value, inbox_url:"https://remote.example/inbox" }), /Unexpected/);
  assert.throws(() => job({ expiresAt:iso(now + FEDERATION_RELAY_TTL_MS + 1) }), /TTL/);
  assert.throws(() => job({ activityId:"https://api.blueski.top/ap/activities/1", payload:{ content:"private" } }), /Unexpected/);
});

test("rejects expired, future and exhausted jobs", () => {
  const value = job();
  assert.equal(isFederationRelayJobExpired(value, now + FEDERATION_RELAY_TTL_MS + 1), true);
  assert.throws(() => job({ createdAt:iso(now + 180_000) }), /future/);
  assert.throws(() => job({ attempt:FEDERATION_RELAY_MAX_ATTEMPTS }), /attempt/);
});

test("retry policy is transient-only, exponential, capped and bounded", () => {
  assert.equal(federationRelayRetryDecision({ attempt:0, httpStatus:401, now }).retry, false);
  const retry = federationRelayRetryDecision({ attempt:2, httpStatus:503, now, jitter:0.5 });
  assert.equal(retry.retry, true);
  assert.equal(retry.nextAttempt, 3);
  assert.equal(retry.retryAt.getTime(), now + 20_000);
  assert.equal(federationRelayRetryDecision({ attempt:4, httpStatus:503, now }).outcome, "dead");
  assert.equal(federationRelayRetryDecision({ attempt:0, timedOut:true, now }).retry, true);
});

test("cleanup expires first then evicts oldest FIFO to both quotas", () => {
  const entries = [
    { id:"old", bytes:40, createdAt:iso(now-3000), expiresAt:iso(now+60_000) },
    { id:"new", bytes:40, createdAt:iso(now-1000), expiresAt:iso(now+60_000) },
    { id:"expired", bytes:1, createdAt:iso(now-5000), expiresAt:iso(now-1) }
  ];
  const plan = planFederationRelayCleanup(entries, { now, maxRecords:1, maxBytes:50 });
  assert.deepEqual(plan.removeIds, ["old","expired"]);
  assert.equal(plan.remainingRecords, 1);
  assert.equal(plan.remainingBytes, 40);
});

test("durable acknowledgment is persisted before disposable spool deletion", async () => {
  const value = job();
  const ack = buildFederationRelayAck({ jobId:value.id, deliveryId:value.delivery_id, idempotencyKey:value.idempotency_key,
    outcome:"delivered", attempt:0, httpStatus:202, acknowledgedAt:iso(now) });
  const order = [];
  const store = { async persistAcknowledgment() { order.push("durable-ack"); }, async deleteJob() { order.push("delete-spool"); } };
  await persistFederationRelayAckAndDelete({ store, job:value, ack });
  assert.deepEqual(order, ["durable-ack","delete-spool"]);
});

test("failed durable acknowledgment never deletes the relay job", async () => {
  const value = job();
  const ack = buildFederationRelayAck({ jobId:value.id, deliveryId:value.delivery_id, idempotencyKey:value.idempotency_key,
    outcome:"delivered", attempt:0, httpStatus:202, acknowledgedAt:iso(now) });
  const store = { async persistAcknowledgment() { throw new Error("D1 unavailable"); }, async deleteJob() { assert.fail("must not delete"); } };
  await assert.rejects(() => persistFederationRelayAckAndDelete({ store, job:value, ack }), /D1 unavailable/);
});

test("atomic replay claim accepts once and rejects a duplicate", async () => {
  const value = job();
  const claimed = new Set();
  const store = { async claimJob(key) { if (claimed.has(key)) return false; claimed.add(key); return true; } };
  assert.deepEqual(await claimFederationRelayJob({ store, job:value, now }), { accepted:true, duplicate:false });
  assert.deepEqual(await claimFederationRelayJob({ store, job:value, now }), { accepted:false, reason:"duplicate" });
});

test("direct Mastodon delivery continues when relay is asleep or unavailable", async () => {
  let directCalls = 0;
  const result = await dispatchOptionalFederationRelay({
    job:job(), relay:{ async isAvailable(){ return false; } },
    async direct(){ directCalls++; return "delivered"; }
  });
  assert.equal(result.path, "direct");
  assert.equal(result.result, "delivered");
  assert.equal(directCalls, 1);
});

test("availability probe failure falls back to direct delivery before any relay offer", async () => {
  let directCalls = 0;
  let offerCalls = 0;
  const result = await dispatchOptionalFederationRelay({
    job:job(),
    relay:{
      async isAvailable(){ throw new Error("Instabox is sleeping"); },
      async offer(){ offerCalls++; return { accepted:true, jobId:"relay_01" }; }
    },
    async direct(){ directCalls++; return "delivered"; }
  });
  assert.equal(result.path, "direct");
  assert.equal(result.result, "delivered");
  assert.equal(directCalls, 1);
  assert.equal(offerCalls, 0);
});

test("accepted relay job stays pending and is not marked remotely delivered", async () => {
  let directCalls = 0;
  const value = job();
  const result = await dispatchOptionalFederationRelay({
    job:value, relay:{ async isAvailable(){ return true; }, async offer(){ return { accepted:true, jobId:value.id }; } },
    async direct(){ directCalls++; }
  });
  assert.equal(result.outcome, "accepted_pending_ack");
  assert.equal(directCalls, 0);
});

test("definitive relay rejection falls back to direct delivery", async () => {
  let directCalls = 0;
  const result = await dispatchOptionalFederationRelay({
    job:job(), relay:{ async isAvailable(){ return true; }, async offer(){ return { accepted:false, definitive:true }; } },
    async direct(){ directCalls++; return "ok"; }
  });
  assert.equal(result.path, "direct");
  assert.equal(directCalls, 1);
});

test("ambiguous relay timeout never races a second direct ActivityPub POST", async () => {
  let directCalls = 0;
  const result = await dispatchOptionalFederationRelay({
    job:job(), relay:{ async isAvailable(){ return true; }, async offer(){ throw new Error("response lost after accept"); } },
    async direct(){ directCalls++; }
  });
  assert.equal(result.outcome, "acceptance_unknown");
  assert.equal(directCalls, 0);
});

test("rejects unsafe activity IDs and delivered acknowledgments without remote 2xx", () => {
  assert.throws(() => validateFederationRelayJob({ ...job(), activity_id:"http://insecure.example/activity" }), /HTTPS/);
  const value = job();
  assert.throws(() => buildFederationRelayAck({ jobId:value.id, deliveryId:value.delivery_id,
    idempotencyKey:value.idempotency_key, outcome:"delivered", attempt:0 }), /successful remote inbox/);
});
