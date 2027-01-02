# Testagram ten-repository integration baseline

This repository owns ActivityPub/WebFinger protocol primitives and conformance fixtures. It is not a production federation server: Main owns production actor identity, WebFinger/inbox/outbox routes, persistence, visibility, moderation, delivery queues, retries and SSRF protections.

## Canonical integration scope

Testagram's canonical integration baseline is exactly ten authoritative repositories, including `Trendyzima/federated-content`. `Trendyzima/Testagram-data-centre-` is auxiliary read-only conformance support outside the ten and is not a platform organ or mesh receiver.

The ten integrated repositories are:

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
| `Trendyzima/federated-content` | Go reference implementation for signed ActivityPub inbox/outbox processing, remote activity lifecycle and delivery-state conformance | Reference/conformance only; Main owns production execution and authorization |

All ten authoritative repositories participate in the integration baseline. Data Centre is outside the ten and is not counted as a mesh receiver.

## Production and ownership invariants

- Main is the product frontend and current production application/runtime. It owns member identity, authorization, local publishing, Blogger ownership, local feeds, media lifecycle and product release. Its current Cloudflare Worker/D1 federation routes and remote-activity queue are transitional implementation details.
- Production domains are `blueski.top`, `www.blueski.top` and `api.blueski.top`; do not restore `testagram.site` as a production website or API domain.
- Cloudflare Workers and D1 are Main's platform execution and primary durable data layer; the protocol library does not own product state. The target federation core and remote-activity store must be provider-neutral and continue operating without Cloudflare Workers, Queues or D1. Cloudflare may provide edge routing, rate limiting, safe metadata caching and payload-free wake signals. The independent federation runtime/storage cutover has not yet been deployed or verified. Each member publishes through their own connected Blogger blog; preserve each member's Google grant, blog ID, post ID and ownership. Blogger remains the durable binary host for member-owned public media.
- The VPS worker is limited to short-lived metadata staging for public Blogger video-feed discovery/injection. It does not download or host video bytes, own identity or D1, provide a general API, become a permanent media origin, or run CI. Its temporary scratch data expires within four hours maximum and is deleted after Main durably acknowledges the candidate queue. Main continues to operate when the worker is unavailable.
- `Trendyzima/federated-content` is the tenth authoritative organ: it supplies a Go reference implementation for signed inbox/outbox processing and delivery-state conformance, not a production runtime. `Trendyzima/Testagram-data-centre-` is auxiliary support outside the ten and must not be counted as a mesh receiver.
- This repository provides portable ActivityPub/WebFinger protocol primitives and conformance. `federated-content` supplies a separate Go reference implementation for signed ingress, inbox/outbox processing and delivery-state conformance. Main owns local actor identity, consent, visibility, moderation and all production execution. The current Main Worker executes federation routes and stores remote activity metadata and durable delivery state in Main-owned D1. This is the approved authority model, not a transitional second-runtime design. The protocol package is portable; product state and production execution remain with Main and D1.
- Only explicitly public and Main-authorized content may be federated. Private, followers-only, encrypted, blocked, deleted or moderated content is excluded. Remote input remains untrusted and must be authenticated, bounded, sanitized, deduplicated and ownership-checked.

A passing package test or CI mesh check is not proof of live production acceptance. Live Blogger member-ownership, ActivityPub interoperability, production Worker health, policy documents, TLS and release acceptance require their own evidence and authorized production process.
