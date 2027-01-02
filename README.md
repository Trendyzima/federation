# TESTAGRAM-FEDERATION — protocol primitives

## Purpose in the Testagram ecosystem

The protocol library and conformance suite for ActivityPub, WebFinger, actor/object serialization, inbox/outbox protocol behavior and federation interoperability. Main uses these primitives to provide Testagram's federated experience.

**Boundary:** It is not a separately deployed social network or identity provider. Main owns actor identity, authorization, durable federation state and public execution.


## Authoritative ten integrated repositories

This current contract supersedes older README references to six, seven or eight repositories and any conflicting historical deployment topology.

| Repository | Responsibility | Runtime boundary |
|---|---|---|
| blogger-and-GitHub- | Main webapp, sole production API, identity, authorization, D1 video catalogue, feeds, Blogger integration and releases | Sole product runtime |
| testagram-flutter-client- | Android/mobile UX, device media selection, native playback and client state | Client only; consumes Main APIs |
| testagram-api | Versioned API contracts, event schemas, OpenAPI, SDKs and compatibility rules | Contract authority; no runtime |
| actions-rank | Cross-repository CI, immutable metadata-only event ledger and receiver acknowledgments, resource-policy checks and offline evaluation; no production ingestion authority | GitHub Actions control plane only |
| federation | Reusable portable ActivityPub/WebFinger primitives, parsing, serialization and conformance | Protocol library only; no independent runtime |
| federated-content | Go reference implementation for signed inbox/outbox processing and delivery-state conformance | Reference/conformance only; Main owns production execution and authorization |
| cdn- | Media-origin compatibility, HTTP range, cache and playback conformance tests | Compatibility tooling; no canonical media store |
| the-algorithm | Deterministic ranking logic, research and offline evaluation | No independent public ranking runtime |
| communitynotes | Community context/notes methodology, scoring research and offline evaluation | Main owns notes and moderation state |
| Testagram-backend- | Isolated temporary video-feed ingestion/injection/staging worker | Optional bounded worker; not a second product backend |


### Unified video ingestion and delivery

The optional Instabox worker is a metadata-only ingestion lane for explicitly connected, member-owned Blogger blogs. It never downloads, stages, transcodes, proxies or re-hosts video bytes. Custom-domain Blogger blogs continue through Main's normal synchronization path.

1. Main verifies the member's Google identity, the member's own Blogger grant, connected blog ID, writable/owner role and consent before scheduling discovery.
2. Main authorizes a bounded job for that exact connected blog. The optional worker reads public Blogger feed metadata only; it cannot enumerate unrelated blogs or choose/override the member, blog or post binding.
3. The worker returns bounded candidate metadata and a checksum. A candidate is not a verified video and cannot enter a public feed by itself.
4. Main independently re-fetches the exact Blogger post using that member's own OAuth grant and verifies the ownership ledger, connected blog, public blog/profile, canonical URL, LIVE status and native Blogger video classification before D1 promotion.
5. Current-state distinction: Main currently runs its product Worker and D1-backed metadata/federation queue on Cloudflare. That is a transitional deployment fact, not the target federation architecture. `federation` owns portable protocol primitives; `federated-content` owns the reference inbox/outbox processing and delivery-state conformance surface. Main alone owns production execution and durable product state. The protocol core must be provider-neutral and able to operate without Cloudflare; Cloudflare may supply edge routing, rate limits, safe metadata caching and optional payload-free wake signals, but must not be the federation authority or required durable source of truth. No independent federation runtime/storage cutover has been proven yet. The VPS scratch spool is disposable and never contains media binaries, OAuth tokens, cookies, private posts or capability URLs. Blogger remains the canonical binary host; clients play directly from Blogger.
6. Main's stricter durable admission budget is six jobs per rolling hour and a 30-minute per-blog cooldown. The D1 candidate queue is capped at 500 pending rows with a four-hour TTL; verification batches are limited to 10 candidates, concurrency five and five-second requests. The worker-side ceiling is 12 jobs/hour and a 15-minute per-blog cooldown.
7. If the worker sleeps, restarts, reaches quota or is unavailable, previously verified D1 feed entries and direct Blogger playback continue. Only new ingestion is deferred. Actions Rank evaluates contracts and ranking quality; it is not a production ingestion runtime.

### Metadata-only VPS spool and lifecycle policy

- Keep the optional lane disabled until the Cloudflare Tunnel, Cloudflare Access service token, HMAC credential and Main-owned D1 queue/state and runtime configuration are configured and reviewed.
- Maximum scratch TTL is four hours from creation; delete immediately after Main durably acknowledges the candidate manifest. Four hours is an upper bound, not a retention target.
- Default scratch envelope: 10 MiB, 100 files, 256 KiB per manifest and one concurrent job. Configure lower limits when the actual provider plan requires them.
- Run cleanup on startup, before admission, after each job and at least every 15 minutes while awake. Cleanup failure stops new admission.
- Enforce hard byte/inode quotas and 70/80/90% high-water behavior; preserve at least 25% filesystem headroom. Never delete non-expired durable state to make room.
- Use bounded job deadlines, request timeouts, response-size limits, per-host concurrency, conditional requests, exponential backoff and a dead-letter state in D1. Do not use keep-alive traffic or wake loops to defeat provider idle policies.
- Never place video bytes, OAuth credentials, cookies, passwords, private content, raw capability URLs or environment dumps in the spool or logs. Redact token-bearing URLs.
- Do not run the legacy general-purpose Go API/PostgreSQL/MinIO stack as a competing product backend. The worker is optional and the platform must continue operating when it is offline.
- No external free tier is guaranteed to remain free or retain the same quotas. Disable the lane if the provider's terms or measured resource envelope do not support it safely.

### Integration acceptance

Prove duplicate-safe discovery; Main-side ownership and visibility enforcement; durable feed availability while InstaBox is stopped; stable pagination; transient-fetch recovery; cleanup after success and crash; resource-limit enforcement; Blogger-native playback and HTTP range behavior; and no authentication regression. A green repository build alone is not system acceptance.

**This repository owns:** reusable ActivityPub/WebFinger protocol types, parsing, validation, serialization and portable protocol conformance. `federated-content` supplies a separate Go reference implementation and signed-ingress/inbox/outbox conformance; Main owns production actors, identity mapping, persistence, moderation, execution and authorization.

`Testagram-data-centre-` is auxiliary read-only conformance support outside the authoritative ten. It is not a platform organ or mesh receiver.

**Video integration:** represent eligible public Blogger video references as attributed federated activity. Do not copy media bytes, replace Blogger playback URLs, expose private attachments or let remote activity bypass Main's ownership and visibility checks. Federation is not part of the InstaBox ingestion control path.

---

# Testagram Federation

> **Repository tag: `TESTAGRAM-FEDERATION`** — ActivityPub protocol primitives, serialization, parsing and conformance tests only. Production identity, persistence, inbox/outbox routes and delivery remain in `Trendyzima/blogger-and-GitHub-`.


## Historical repository inventories

Older six-repository inventories are retained only in [docs/SIX_REPOSITORY_INTEGRATION.md](docs/SIX_REPOSITORY_INTEGRATION.md) as audit artifacts. They are superseded by the ten-repository table above and [INTEGRATION_CONTRACT.md](INTEGRATION_CONTRACT.md). Do not use six-, seven-, eight- or nine-repository lists as the current integration baseline.

Blogger remains each member's canonical public media host. Federation carries virtual, attributed references to eligible public remote media; it does not fetch, copy, transform, cache or re-host media binaries. Private, followers-only, encrypted and private-community media must not be exported as public Blogger URLs.

Before repository operations, verify the exact owner/name, default branch and commit. Inspect complete diffs and current-base CI before merging. Never infer production deployment from CI success or modify production secrets from this repository.

A portable, runtime-agnostic ActivityPub protocol package for Testagram; its core must not depend on Cloudflare Workers or Cloudflare durable storage.

## Ownership boundary

- `blogger-and-GitHub-` remains the product frontend and current production application runtime. It owns member identity, canonical local posts, moderation, Blogger ownership and local authorization. Its current Worker/D1 federation persistence is transitional; it must not define the target federation core or require Cloudflare for federation continuity.
- This repository contains portable protocol primitives, validation, interoperability fixtures and conformance tests. It does not own member identity or local product records. The intended federation core must remain provider-neutral and be independently operable without Cloudflare; no independent runtime has been deployed or verified yet.
- `actions-rank` remains GitHub-Actions-only orchestration and repository contract validation.
- Main remains authoritative for member consent, local visibility, Blogger ownership, moderation and the decision to export a local object. The federation core handles remote ActivityPub protocol execution and remote activity lifecycle without making Cloudflare a required authority. A local member post is never silently made public by this package.
- ActivityPub actor IDs are Testagram-owned and derived from the canonical Testagram origin and handle. They must not be derived from, keyed by, or changed with a member's Blogger blog ID; Blogger is a publishing/media destination, not the federation identity provider.

## Hybrid delivery integration

The main Blueski Worker remains the only production federation runtime. Its D1 outbox is authoritative; an optional Cloudflare Queue carries payload-free wake hints to the same D1-backed dispatcher, with the scheduled dispatcher retained as recovery. GitHub Actions coordinates cross-repository contracts and CI, not per-recipient ActivityPub delivery. See [INTEGRATION_CONTRACT.md](INTEGRATION_CONTRACT.md) for the complete ownership and rollout rules. This library does not provision queues, register webhooks, own production routes or store delivery state.

## Blueski internal webhooks

The federation package defines a separate, provider-neutral signed event envelope for Blueski-owned component coordination. It does not replace standard ActivityPub inbox delivery to Mastodon or other Fediverse servers. See [the webhook event contract](docs/webhook-event-contract.md) for exact-byte HMAC signing, per-consumer key derivation, replay protection, event allowlists, payload minimization and idempotency.

## Protocol scope

The package supplies ActivityPub serialization, parsing, validation, actor/Note/Create/Update/Follow helpers, legacy HTTP Signature verification, RFC9421 RSA/Ed25519 signing and verification primitives, and protocol conformance tests. The authoritative Worker integrates these primitives with account-owned actor identity, authenticated inbox/outbox and WebFinger routes, persistent follows and activity idempotency, moderation and visibility enforcement, SSRF-conscious remote fetches, queued delivery, retries and dead-letter handling. Federation remains member-opt-in and production activation is deliberately bounded: public WebFinger route ownership and live Mastodon/Misskey interoperability acceptance remain separate release gates, and DNS-rebinding defenses require independent validation. The package itself never owns those runtime routes, identities, storage or delivery jobs.

## Development

Requires Node.js 20 or newer.

```sh
npm test
npm run check
npm pack --dry-run
```

CI verifies the complete public export surface and matching TypeScript declarations on Node.js 20 and 22. The package check is a dry run; it does not publish a release.

No production secrets are stored here. No scheduled workflow publishes content.

## External video objects

The protocol library can serialize an explicitly authorized external video reference as an ActivityStreams `Video` object. A legacy YouTube watch link may remain an external reference only; it is not a Testagram upload destination, canonical storage host, native player or fallback. It preserves Testagram actor attribution and source identity, and deliberately does not emit a copied `contentUrl`, media bytes, or a substitute playback endpoint. The production runtime remains responsible for OAuth consent, visibility checks, member controls, API-data retention, moderation, and feed indexing. This helper is protocol serialization only.


See [INTEGRATION_CONTRACT.md](INTEGRATION_CONTRACT.md) for the current ten-organ ownership and federation contract.


## Remote federated media — reference-first

Remote ActivityStreams attachments remain hosted by their originating instance. The runtime may retain canonical HTTPS attachment URLs and bounded descriptive metadata (media type, alt text/name, dimensions and blurhash), but ordinary inbox, discovery and feed paths must not download, proxy, cache or copy remote media bytes. The UI requests a remote resource only after an explicit viewer action and loads it directly from the origin. Images, video, audio and documents retain their standard ActivityStreams attachment semantics; no Blueski-only attachment envelope is added. A member-initiated, rights-confirmed import into that member's own Blogger blog is a separate opt-in operation, never an automatic fallback.
