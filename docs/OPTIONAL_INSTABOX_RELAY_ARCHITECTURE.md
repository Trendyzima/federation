# Optional Instabox ActivityPub egress relay

Status: implementation contract; not a production deployment claim.

## Ownership and protocol boundary

Main Worker + D1 remain the only authoritative federation runtime. They own actor identities, public/private keys, follower relationships, inbox/outbox records, delivery payloads, recipient inbox URLs, moderation and delivery status. Mastodon interoperability remains standard ActivityPub over HTTPS with Main-generated HTTP signatures.

Instabox is not a Mastodon instance, actor host, inbox, outbox, identity provider or general federation database. It is an optional outbound egress executor. It must be possible to disable, suspend, delete or lose the VPS without losing federation state or blocking Main's direct dispatcher.

## Delivery flow

1. Main atomically claims a durable D1 delivery row and records a unique lease/fencing token.
2. Main sends a signed internal webhook containing only the v1 relay job metadata: opaque job ID, durable delivery ID, canonical activity ID, idempotency key, creation/expiry timestamps and attempt number. No remote inbox URL, activity JSON, member ID, private key, credential, Blogger data or media bytes.
3. Instabox verifies HMAC, timestamp, consumer identity, exact body digest, schema, TTL, quota and atomic replay claim. The relay ledger is disposable and expires within 15 minutes.
4. The VPS retrieves a one-delivery execution envelope from Main using a short-lived, single-use capability bound to the job ID, delivery ID, attempt and lease. Main returns the exact authorized destination and already-signed ActivityPub request. The private signing key is never sent to Instabox. The request envelope exists in relay memory only and is not written to spool, logs, crash dumps or tracing.
5. Instabox sends the standard ActivityPub POST to the exact Main-authorized HTTPS inbox. It does not resolve actor profiles, discover destinations or follow redirects. The relay applies strict timeout, response-size and network destination controls.
6. On a verified remote 2xx, Instabox persists a minimal temporary delivery result in its bounded ledger, then sends a signed acknowledgment to Main. Main verifies the acknowledgment and atomically marks the matching D1 row delivered under the same lease/fencing token.
7. Only after Main's durable acknowledgment succeeds does Instabox delete the job/ledger material. A failed acknowledgment leaves only the minimal record until retry, TTL or FIFO eviction. Main D1 remains the recovery source.

## Lease and duplicate prevention

A relay acceptance is not a remote delivery success. Main must move the D1 row into a distinct `relay_pending` state with the same fencing token and an explicit expiry. The ordinary direct dispatcher must not reclaim a `relay_pending` row on its existing five-minute stale-`sending` rule. A reconciler may return it to `retry` only after the relay lease expires or Main obtains a definitive rejection. A late acknowledgment with an old fencing token must be rejected.

Main's direct dispatcher and relay executor must never independently own the same delivery lease. If the relay is known asleep/unavailable before acceptance, Main immediately uses direct delivery. If the relay definitively rejects a job, Main falls back to direct. If the offer times out or its response is lost, acceptance is ambiguous: Main does not issue a second POST; it reconciles the same idempotency key and lease until the outcome is known or the lease expires. ActivityPub activity IDs remain stable across attempts.

## Temporary data policy

- Maximum relay job TTL: 15 minutes.
- Maximum local ledger: 256 records and 64 MiB.
- Expired entries are deleted first; quota pressure then evicts oldest-created entries FIFO.
- Maximum five attempts including the first; retry only timeouts, 408, 425, 429 and 5xx. Backoff starts at 5 seconds, uses bounded jitter and caps at 5 minutes.
- Store only opaque job/delivery IDs, idempotency key, attempt, timestamps, lease fingerprint and minimal remote status/ack metadata.
- Never persist inbox URL, ActivityPub body, private signing key, actor registry, follower graph, credentials, user data, Blogger data or media.
- Do not log request bodies, signatures, capability tokens or remote inbox URLs. Redact error messages before persistence.
- Remove transient request material from memory after each attempt; clear temporary files on shutdown; TTL/FIFO cleanup runs before admission and periodically.
- If cleanup cannot establish quota compliance, reject new relay work and let Main deliver directly.

## Availability behavior

The relay is optional. Main's D1 scheduler and direct ActivityPub dispatcher remain enabled independently of Instabox. Relay health checks are bounded and cannot delay local publishing or ordinary direct delivery. The VPS never sits on the path for WebFinger, actor documents, inbound inbox, follow operations, local feeds, Blogger publishing or media playback.

## Required integration tests before deployment

- HMAC signature, timestamp freshness, body digest, consumer identity and schema rejection.
- Atomic replay claim under concurrent duplicate delivery.
- D1 lease fencing, relay_pending exclusion from direct claim, stale lease recovery and late-ack rejection.
- Relay asleep, stopped, full, expired, unreachable, definitive rejection and ambiguous timeout.
- Main direct delivery succeeds while VPS is unavailable.
- Remote 2xx acknowledgment is persisted in D1 before local spool deletion.
- D1 acknowledgment outage retains only bounded temporary state and does not falsely mark delivered.
- TTL cleanup, FIFO eviction, crash/restart recovery, byte and record quotas.
- ActivityPub destination SSRF/redirect protections and no request-body/key/token logging.
- Real Mastodon-compatible inbox test proving standard signed ActivityPub delivery.

The pure protocol tests in `test/relay.test.js` cover the portable contract and fail-open decision boundaries. They do not replace the Main/D1/VPS integration tests above.
