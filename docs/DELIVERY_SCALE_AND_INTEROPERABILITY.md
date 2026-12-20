# Federation delivery scale and interoperability

Federation is a protocol library and conformance suite. Main owns production inbox/outbox routes, D1 persistence, moderation, actor mapping, queues and delivery.

## Required behavior at scale
- Verify HTTP signatures and bounded request bodies before parsing or persistence.
- Deduplicate inbound activity IDs with a unique constraint and actor/object ownership checks.
- Apply per-actor and per-origin-host rate limits; isolate abusive or unavailable hosts.
- Persist outbound activities before acknowledging local actions. Main dispatches with bounded concurrency, lease ownership, jittered exponential backoff and a terminal/dead-letter state.
- Bound fanout by recipient batches and per-host delivery budgets. Never synchronously fan out to every follower during a user request.
- Keep actor IDs stable and independent of email/username changes.
- Enforce Public/followers-only/private audience rules at serialization and delivery time.
- Undo/Delete/block/suspension must prevent stale queued activities from resurrecting removed content.

## Protocol support
- Mastodon and Elk are ActivityPub clients; compatibility is tested through shared ActivityPub/WebFinger conformance, not brand-specific code paths.
- Bluesky is AT Protocol, not ActivityPub. No ATProto support is claimed by this library. A future adapter requires its own signed-record, identity, relay/firehose, moderation and conformance design.
- X, Quora and Facebook-inspired product interactions are native Testagram features and are not Federation protocols.

## Conformance cases
Test duplicate delivery, out-of-order Create/Update/Delete, remote 410/429/5xx, slow hosts, signature key rotation, SSRF/redirect restrictions, actor suspension, blocked domains, private audience leakage and retry exhaustion. A remote outage must never block local publishing or local feed reads.
