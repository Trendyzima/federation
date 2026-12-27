# Blueski signed webhook event contract

Status: protocol-library implementation and target architecture contract. This document does not claim that the production hosting migration is complete.

## 1. Two protocols, two responsibilities

Blueski uses standard ActivityPub for communication with Mastodon and other Fediverse servers. Remote inbox delivery remains a normal ActivityPub JSON POST with the actor's supported HTTP Signature / HTTP Message Signature. Do not wrap remote ActivityPub requests in a Blueski-only JSON envelope; doing so would break interoperability.

Blueski internal webhooks are a separate event interface for coordinating Blueski-owned components and repositories. They are signed, versioned, metadata-only notifications. They do not replace the durable federation outbox or remote ActivityPub delivery.

## 2. Runtime ownership and provider boundary

- Blueski's federation core owns actor identity, authorization, public/private policy, ActivityPub semantics, event IDs, durable outbox semantics, idempotency, retries and delivery state.
- The `federation` repository provides portable protocol and webhook primitives. It is not a separate public API server.
- Main remains the single product/API authority. The federation core must be separable from Cloudflare-specific bindings so it can run on an independently selected Node-compatible origin.
- GitHub webhooks and Actions are the repository control plane: CI, immutable source pinning, contract checks, release automation, offline evaluation and operator recovery. They are not the per-post or per-recipient live runtime.
- Cloudflare is a supporting edge provider only in the target architecture: DNS, optional WAF/admission protection, short-lived public metadata caching and optional edge acceleration. A Cloudflare Queue may be used as a best-effort wake-up hint, never as the sole durable event store.
- Cloudflare D1 is the current implementation's metadata database. It is a transitional hosting dependency, not proof that the target federation core is provider-independent. The target requires a portable durable storage adapter and an independently hosted origin before Cloudflare can be described as non-critical.

## 3. Signed event envelope

Version 1 has exactly these top-level fields:

```json
{
  "version": 1,
  "id": "evt_0123456789abcdef0123456789abcdef",
  "producer": "main",
  "type": "federation.activity.accepted",
  "created_at": "2026-12-27T09:00:00.000Z",
  "data": {
    "activity_id": "https://blueski.top/ap/activities/123",
    "actor_id": "https://api.blueski.top/ap/actors/opaque-id",
    "recipient_count": 12,
    "trace_id": "trace_123"
  }
}
```

Allowed event types:
- `federation.activity.accepted`
- `federation.delivery.delivered`
- `federation.delivery.retrying`
- `federation.delivery.dead`
- `federation.actor.updated`
- `federation.relationship.changed`
- `federation.object.published`
- `federation.object.deleted`

Allowed data keys:
- `activity_id`, `actor_id`, `object_id`, `delivery_id`
- `recipient_count`, `status`, `reason_code`, `trace_id`, `remote_domain_hash`

The event body is capped at 16 KiB. Unknown top-level fields and unknown data keys are rejected. Never include post text, email addresses, member credentials, OAuth tokens, Blogger posting addresses, private keys, private feed history, media bytes or raw private behavior. Prefer stable opaque references and aggregate counts.

## 4. HMAC authentication

Each consumer gets a distinct key derived from the platform root using HKDF-SHA-256 with the fixed context `blueski:federation:webhooks:v1` and consumer-specific info `consumer:<consumer-id>`. Do not reuse a raw APP_CRYPTO_SECRET as an HTTP header value or share one consumer's derived key with another.

Headers:
- `X-Blueski-Event-Id`: exact envelope event ID.
- `X-Blueski-Webhook-Timestamp`: Unix seconds.
- `X-Blueski-Webhook-Signature`: `v1=<lowercase-hex-HMAC-SHA256>`.

The MAC covers the exact raw body bytes and the event ID and timestamp:
`<timestamp>.<event-id>.<raw-body>`.

Receivers must:
1. Enforce the 16 KiB body cap before parsing.
2. Verify the timestamp is within the five-minute replay window.
3. Verify HMAC over the exact received bytes.
4. Parse strict UTF-8 JSON and validate the exact envelope schema.
5. Require the header event ID to equal the envelope ID.
6. Insert the event ID into a durable unique-key inbox ledger before acknowledging.
7. Process idempotently; duplicate event IDs return the prior acknowledgment and never repeat side effects.

A valid signature is authentication, not authorization. Every consumer still checks producer, event type, referenced object ownership and allowed operation.

## 5. Delivery, batching and backpressure

- Persist the event/outbox record before attempting any notification.
- Use bounded delivery attempts, exponential backoff with jitter, per-consumer and per-domain concurrency limits, and a dead-letter state.
- Retry transient 429/5xx/timeouts; honor remote `Retry-After` within configured caps. Do not hot-loop on 4xx policy failures.
- Coalesce low-value telemetry and GitHub control-plane signals. One Actions run per social action is prohibited.
- GitHub repository dispatch is reserved for low-volume, metadata-only integration events and periodic batch summaries.
- A Cloudflare Queue wake hint is optional and contains no event payload or personal data. If it fails or its quota is exhausted, the core's durable outbox poller continues.
- A provider outage must not discard the outbox or block local publishing. Inbound ActivityPub responses are sent only after the signed activity has been durably accepted by the authoritative store.
- Shared inbox delivery is preferred when recipient actors on one remote instance share a trusted inbox; recipient authorization and follower state are still checked individually.

## 6. Cloudflare quota isolation

Cloudflare must not be required for every federation write, queue operation, or remote delivery in the target architecture. Do not create R2, KV, Durable Object or Queue resources just to mirror events. Public discovery cache is short-lived and disposable. WAF/rate-limiting is an optimization; core authorization and abuse controls remain in Blueski.

The existing Main production API currently uses Cloudflare Workers and D1. Therefore Cloudflare is still a runtime and persistence dependency today. This document sets the target boundary; it does not claim that an alternate origin or storage adapter has already been deployed. Before declaring Cloudflare supporting-only, move the live API/federation ingress and durable state to the selected independent origin/storage provider, then test direct-origin operation with Cloudflare edge features disabled.

## 7. Required cross-repository integration

- Main: owns event creation, durable outbox, identity and authorization.
- Federation: owns portable ActivityPub and signed webhook primitives plus conformance vectors.
- API contracts: owns the versioned envelope and consumer schemas.
- Actions Rank: validates pinned repository contracts and offline event samples; no live user data.
- CDN compatibility: tests public Blogger-origin URLs and caching boundaries only.
- Flutter: consumes Main APIs; never receives webhook signing keys.
- Algorithm and Community Notes: receive bounded, authorized inputs through Main-owned APIs; never receive raw private feed history.
- Video worker: cannot emit actor, identity or social events; it supplies untrusted video metadata candidates only.
- Data Centre: verifies event retention, deduplication, expiry and recovery properties offline.

No repository is allowed to create a competing actor registry, identity authority, production API or independent federation outbox.

## 8. Release acceptance

A production release must prove:
1. ActivityPub inbox and remote delivery still use standard ActivityPub payloads and HTTP signatures.
2. Internal webhook HMAC, timestamp, event ID binding and strict schema checks pass.
3. Duplicate delivery IDs cause no repeated side effects.
4. Outbox records survive process restarts and provider outages.
5. Cloudflare Queue/cache/rate-limit failure does not lose events.
6. GitHub Actions is not on the live request path and is not invoked per member action.
7. The independent origin and durable store can serve the full federation API with Cloudflare proxy/cache/Workers disabled.
8. Mastodon interoperability succeeds against real remote instances.
9. Existing account records and member-owned Blogger assets remain untouched.
