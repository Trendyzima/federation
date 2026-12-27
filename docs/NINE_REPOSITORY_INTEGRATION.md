# Testagram ten-repository integration — Federation boundary

**Status:** current owner-directed integration contract. Main is the sole production application/runtime and source of truth.

## Ten integrated repositories

| Repository | Responsibility | Runtime boundary |
|---|---|---|
| `Trendyzima/blogger-and-GitHub-` | Product frontend and current production runtime; local identity, authorization, publishing, feeds, Blogger ownership and product release | Sole product runtime; current Worker/D1 federation path is transitional |
| `Trendyzima/testagram-flutter-client-` | Android client and native playback | Client only; consumes Main APIs |
| `Trendyzima/testagram-api` | OpenAPI, schemas, SDKs, route registry and compatibility contracts | Contract authority; no runtime |
| `Trendyzima/actions-rank` | Cross-repository CI, immutable source pins and offline ranking evaluation | GitHub Actions only |
| `Trendyzima/federation` | Portable ActivityPub/WebFinger protocol core, remote-activity lifecycle contracts and conformance | Protocol core; independent runtime not yet deployed |
| `Trendyzima/cdn-` | Blogger-origin delivery and compatibility fixtures | Test/compatibility only; no media origin |
| `Trendyzima/the-algorithm` | Ranking research and deterministic evaluation | No independent production runtime |
| `Trendyzima/communitynotes` | Contextual notes, rating/scoring research and evaluation | Main owns records, authorization and moderation |
| `Trendyzima/Testagram-backend-` | Optional bounded Blogger video-feed metadata ingestion/staging worker | No general-purpose backend; optional bounded worker only |
| `Trendyzima/Testagram-data-centre-` | Supporting data-lifecycle, retention, expiry, deletion, recovery, privacy and resource-boundary conformance | Supporting CI/conformance node only; no production runtime |

`Trendyzima/Testagram-data-centre-` is one of the ten integrated repositories and has a supporting lifecycle, retention, expiry, deletion, recovery, privacy and resource-boundary conformance role. It is not a product runtime, independent database, identity authority or durable media origin. This document records architecture roles and does not assert that every repository or live acceptance gate is complete.

## Authority and identity

- Main owns member identity, Google OAuth sessions, connected Blogger ownership, local social records, feed eligibility, ActivityPub actor identity, consent, moderation and product deployment. The current Worker still owns WebFinger/inbox/outbox routes and D1-backed remote activity state as a transitional implementation; that is not the target federation architecture.
- Production domains are `blueski.top`, `www.blueski.top` and `api.blueski.top`. Do not use `testagram.site` as a production website, API or canonical identity domain.
- Cloudflare is supporting infrastructure, not the federation core or its durable authority. The target is a provider-neutral federation runtime and independent durable remote-activity store that continue operating if Cloudflare Workers, Queues and D1 are unavailable. Cloudflare may provide edge routing, rate limits, safe metadata caching and payload-free wake signals. The independent runtime/storage cutover is not yet deployed or verified.
- Blogger is each member's own publishing destination and durable public-media origin. Preserve each member's existing Google grant, blog ID, post ID and ownership. No central Blogger account replaces member ownership.
- Federation actor IDs are stable Testagram identities on the canonical Blueski origin; never derive identity from a Blogger blog ID.
- Only explicitly public, eligible and Main-authorized objects may be federated. Followers-only, private, encrypted, blocked, deleted or moderated content is excluded. Federation never makes local content public by default.

## Federation repository boundary

This repository supplies portable protocol serialization, parsing, validation, actor/object/activity helpers, HTTP-signature primitives and conformance tests. It does not own member accounts or local moderation. The target is to grow this provider-neutral core into independently operable federation execution and remote-activity persistence without Cloudflare dependency; that runtime is not yet deployed. Until then, Main's Worker remains the transitional route/queue adapter. Main must enforce authorization and visibility before exporting local content, while the federation core enforces inbound actor/object ownership, replay/idempotency and protocol conformance.

Remote URL fetching, DNS rebinding/SSRF controls, request limits, signing-key rotation, retry/dead-letter behavior, WebFinger route ownership and live Mastodon/Misskey interoperability remain Main runtime and production acceptance responsibilities. Syntactic URL validation inside this package is not proof of complete SSRF protection.

## Blogger media and optional VPS ingestion

- Blogger is the canonical binary host for member-owned public videos. D1 stores metadata and stable feed keys, never video bytes. The browser/player fetches media directly from Blogger; the Worker and federation package do not relay video bytes.
- The optional Instabox worker reads public Blogger feed metadata only for explicitly connected blogs. It never downloads, stages, transcodes, proxies or re-hosts media binaries and never handles OAuth sessions or federation.
- Main re-fetches the exact candidate post using the member's own Google/Blogger grant and checks owner ledger, blog identity, public visibility, canonical URL, LIVE status and native-video classification before promotion.
- VPS scratch data expires within four hours maximum and is deleted immediately after durable Main/D1 acknowledgment. The D1 candidate queue is capped at 500 pending rows with a four-hour TTL; Main's durable budget is six jobs/hour and 30-minute per-blog cooldown. Worker-side ceilings are 12 jobs/hour and 15-minute per-blog cooldown.
- The lane remains disabled until Tunnel, Access service token, HMAC and D1 access and metadata prerequisites are configured. If the VPS is unavailable, verified D1 feeds, publishing, federation and Blogger playback continue; only new metadata discovery is deferred.
- No free-tier permanence is guaranteed. Provider limits and terms must be measured and respected; disable the lane when they cannot be met safely.

## Integration acceptance

A successful package test or cross-repository CI run is not production acceptance. Keep these gates separate:

1. Protocol package tests and Main Worker typecheck/build.
2. Canonical WebFinger/NodeInfo routes and TLS on the Blueski domains.
3. Inbound/outbound ActivityPub signature, replay, idempotency, visibility, block/deletion and retry/dead-letter tests.
4. Live read-only Mastodon/Misskey interoperability.
5. Independent SSRF/DNS-rebinding validation for remote fetches.
6. Real member/account acceptance for connected Blogger ownership and public media references.
7. Production Worker deployment and route evidence, performed only through the authorized Main release process.

No secrets, production data, DNS, Worker routes, D1 schema or external accounts are modified by this protocol repository.

## Media reference boundary across all ten repositories

Blogger stores each creator's public media binaries in that creator's own connected blog. The current Main Worker/D1 stores local metadata and verified Blogger references; this is a transitional storage detail, not the target remote federation store. The target frontend represents remote posts as virtual, attributed references to origin objects and media URLs. The independent federation core stores only minimal remote-activity metadata and never downloads, copies, caches or serves media bytes. Main applies visibility, moderation, block and deletion checks before any reference is federated. No R2/B2/VPS media origin or tokenized player URL cache is part of this library.
