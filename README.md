# Testagram Federation

> **Repository tag: `TESTAGRAM-FEDERATION`** — ActivityPub protocol primitives, serialization, parsing and conformance tests only. Production identity, persistence, inbox/outbox routes and delivery remain in `Trendyzima/blogger-and-GitHub-`.


## Canonical nine-repository Testagram scope

The owner-directed integration set is exactly eight repositories:

1. **[Trendyzima/blogger-and-GitHub-](https://github.com/Trendyzima/blogger-and-GitHub-) — `TESTAGRAM-MAIN`:** sole production application, Worker/D1, member identity, authorization, Blogger publishing, media ownership and deployment authority.
2. **[Trendyzima/testagram-flutter-client-](https://github.com/Trendyzima/testagram-flutter-client-) — `TESTAGRAM-FLUTTER`:** native client and playback; consumes Main's public API only.
3. **[Trendyzima/testagram-api](https://github.com/Trendyzima/testagram-api) — `TESTAGRAM-API-CONTRACTS`:** versioned schemas, OpenAPI and SDK compatibility; no runtime.
4. **[Trendyzima/actions-rank](https://github.com/Trendyzima/actions-rank) — `TESTAGRAM-ACTIONS-RANK`:** immutable pins and CI only.
5. **[Trendyzima/federation](https://github.com/Trendyzima/federation) — `TESTAGRAM-FEDERATION`:** this ActivityPub protocol package only.
6. **[Trendyzima/cdn-](https://github.com/Trendyzima/cdn-) — `TESTAGRAM-CDN-COMPAT`:** Blogger-origin compatibility fixtures only; not a deployed media service.\n7. **[Trendyzima/the-algorithm](https://github.com/Trendyzima/the-algorithm) — `TESTAGRAM-ALGORITHM`:** ranking research and offline deterministic evaluation; no standalone runtime.\n8. **[Trendyzima/communitynotes](https://github.com/Trendyzima/communitynotes) — `TESTAGRAM-COMMUNITY-NOTES`:** notes/rating/scoring research; Main owns product records and authorization.

`Trendyzima/Testagram-backend-` is repository nine and the owner-reported current Instabox workload/source to inventory and migrate; it is not a target runtime. `Trendyzima/Testagram-data-centre-` remains supporting/legacy pending reconciliation. This repository is not a separate API, VPS service, member database, identity provider or production federation runtime. Main alone owns production domains, Worker/D1, identity, authorization, inbox/outbox routes, persistence, moderation and delivery execution. Actions Rank never becomes a second runtime. API is a contract control plane. CDN is compatibility-only.

Blogger remains each member's canonical public media host. Federation may serialize verified public Blogger media references and attribution, but it never fetches, copies, transforms, caches or re-hosts media binaries. Private, encrypted, followers-only and private-community media must not be exported as public Blogger URLs.

Before repository operations, verify the exact owner/name, default branch and commit. Inspect complete diffs and current-base CI before merging. Never infer production deployment from CI success or modify production secrets from this repository.

A reusable, Cloudflare-Workers-compatible ActivityPub protocol package for Testagram.

9. `Trendyzima/Testagram-backend-` — backend migration source only; migrate required responsibilities into Main/approved managed services before VPS retirement.\n\n## Ownership boundary

- `blogger-and-GitHub-` remains the sole authoritative Testagram production runtime and owns member identity, canonical posts, moderation, D1 persistence, feed ranking, and production routes.
- This repository contains protocol primitives, validation, interoperability fixtures, and conformance tests. It is **not** a separately deployed API, VPS service, member database, or identity provider.
- `actions-rank` remains GitHub-Actions-only orchestration and repository contract validation.
- The main runtime decides which Testagram objects are public and eligible for federation. A local member post is never silently made public by this package.
- ActivityPub actor IDs are Testagram-owned and derived from the canonical Testagram origin and handle. They must not be derived from, keyed by, or changed with a member's Blogger blog ID; Blogger is a publishing/media destination, not the federation identity provider.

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


See [docs/SIX_REPOSITORY_INTEGRATION.md](docs/SIX_REPOSITORY_INTEGRATION.md) for the complete cross-repository media contract.
