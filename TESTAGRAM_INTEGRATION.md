# Testagram ten-node integration (nine core + one supporting node)

This repository owns ActivityPub/WebFinger protocol primitives and conformance fixtures. It is not a production federation server: Main owns production actor identity, WebFinger/inbox/outbox routes, persistence, visibility, moderation, delivery queues, retries and SSRF protections.

## Canonical integration scope

Testagram has nine core repositories plus one supporting Data Centre integration repository. The ten-node CI mesh includes all ten; Data Centre is a supporting data-lifecycle/migration/retention/deletion/recovery/privacy/resource-boundary conformance node, not a production runtime, public API, identity authority, independent database or media origin.

The nine core repositories are:

| Repository | Responsibility | Runtime boundary |
|---|---|---|
| `Trendyzima/blogger-and-GitHub-` | Main webapp, sole production runtime, identity, authorization, D1, publishing, feeds, media lifecycle, federation routes and deployment | Sole product/runtime authority |
| `Trendyzima/testagram-flutter-client-` | Android client and playback consumer | Client only; consumes reviewed Main APIs |
| `Trendyzima/testagram-api` | OpenAPI, schemas, SDKs, route inventory and compatibility contracts | Contract authority; no runtime |
| `Trendyzima/actions-rank` | Cross-repository CI, immutable pins and offline ranking evaluation | GitHub Actions control plane only |
| `Trendyzima/federation` | ActivityPub/WebFinger protocol primitives and conformance | Protocol library only; Main owns production execution |
| `Trendyzima/cdn-` | Blogger-origin media compatibility fixtures | Compatibility tooling only; no permanent media origin |
| `Trendyzima/the-algorithm` | Ranking research and deterministic offline evaluation | Research only; no standalone production service |
| `Trendyzima/communitynotes` | Contextual notes, rating/scoring research and evaluation | Main owns product records, authorization and moderation |
| `Trendyzima/Testagram-backend-` | Bounded temporary video-feed metadata ingestion, injection and staging | Restricted optional worker only; never a competing general backend |

The tenth supporting repository is `Trendyzima/Testagram-data-centre-`. It participates in CI source-pin verification and metadata-only acknowledgments, but it is not part of the product runtime graph. The nine-core product source lock and ten-node integration registry intentionally describe different scopes.

## Production and ownership invariants

- Main is the only production application/runtime and owns the Cloudflare Worker, Pages, D1, identity, authorization, publishing, feeds, media lifecycle, federation routes and release process.
- Production domains are `blueski.top`, `www.blueski.top` and `api.blueski.top`; do not restore `testagram.site` as a production website or API domain.
- Cloudflare is the durable platform/backend layer. Each member publishes through their own connected Blogger blog; preserve each member's Google grant, blog ID, post ID and ownership. Blogger remains the durable binary host for member-owned public media.
- The VPS worker is limited to short-lived metadata staging for public Blogger video-feed discovery/injection. It does not download or host video bytes, own identity or D1, provide a general API, become a permanent media origin, or run CI. Its temporary scratch data expires within four hours maximum and is deleted after Main durably acknowledges the candidate queue. Main continues to operate when the worker is unavailable.
- `Trendyzima/Testagram-data-centre-` is the tenth supporting CI/conformance node, not a core product runtime. `federated-content` is not part of the canonical ten-repository inventory and must not be counted as an additional repository or become a competing production runtime.
- Federation remains a protocol library. Main owns production actor identity, WebFinger/inbox/outbox routes, persistence, visibility, moderation, delivery queues, retries and SSRF protections.
- Only explicitly public and Main-authorized content may be federated. Private, followers-only, encrypted, blocked, deleted or moderated content is excluded. Remote input remains untrusted and must be authenticated, bounded, sanitized, deduplicated and ownership-checked.

A passing package test or CI mesh check is not proof of live production acceptance. Live Blogger member-ownership, ActivityPub interoperability, production Worker health, policy documents, TLS and release acceptance require their own evidence and authorized production process.
