# Testagram Federation

> **Repository tag: `TESTAGRAM-FEDERATION`** — reusable ActivityPub protocol primitives, serialization, parsing, signature helpers, fixtures and conformance tests. Main owns all production identity, authorization, routes, persistence, inbox/outbox and delivery execution.

## Owner-approved six-repository integration scope

The six repositories form one Testagram product through versioned contracts. They are not six competing production runtimes.

1. **[Trendyzima/blogger-and-GitHub-](https://github.com/Trendyzima/blogger-and-GitHub-) — `TESTAGRAM-MAIN`**: sole production frontend, Cloudflare Worker/D1, identity, authorization, social records, Blogger publishing orchestration, media ownership, feeds and release authority.
2. **[Trendyzima/testagram-flutter-client-](https://github.com/Trendyzima/testagram-flutter-client-) — `TESTAGRAM-FLUTTER`**: native Android/mobile UI, local media selection and playback; consumes Main APIs only.
3. **[Trendyzima/testagram-api](https://github.com/Trendyzima/testagram-api) — `TESTAGRAM-API-CONTRACTS`**: OpenAPI, schemas, SDKs, compatibility rules and immutable source pins; no runtime gateway.
4. **[Trendyzima/actions-rank](https://github.com/Trendyzima/actions-rank) — `TESTAGRAM-ACTIONS-RANK`**: cross-repository GitHub Actions, contract validation and regression orchestration only.
5. **[Trendyzima/federation](https://github.com/Trendyzima/federation) — `TESTAGRAM-FEDERATION`**: ActivityPub protocol library and conformance tests; no production service.
6. **[Trendyzima/cdn-](https://github.com/Trendyzima/cdn-) — `TESTAGRAM-CDN-COMPAT`**: non-deployed Blogger-origin delivery compatibility fixtures; no durable media store or required byte-proxy runtime.

## Canonical media ownership

Each member publishes through their own connected, authorized Blogger blog. Blogger is the canonical binary host for supported public Testagram photos and videos. Main owns the upload preparation, ownership checks, Blogger reconciliation, verification, attachment, feed synchronization and revocation lifecycle. D1 stores verified metadata and references only, never media bytes. Federation may export verified public Blogger references and attribution, preserving ActivityPub audience addressing; it never copies or re-hosts media bytes. YouTube is not a required upload, storage or playback dependency.

Before every repository operation, verify the exact owner/name, default branch and current commit. Before merging, inspect the complete diff and current-base CI. Never infer production deployment from CI success. Do not rotate or replace existing production secrets as part of routine repository work.

## Ownership boundary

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

The protocol library can represent a member-authorized external YouTube video as an ActivityStreams `Video` object whose URL is a canonical YouTube watch link. It preserves Testagram actor attribution and source identity, and deliberately does not emit a copied `contentUrl`, media bytes, or a substitute playback endpoint. The production runtime remains responsible for OAuth consent, visibility checks, member controls, API-data retention, moderation, and feed indexing. This helper is protocol serialization only.


## Owner-approved six-repository scope expansion

The historical three-repository allowlist above is superseded by the project owner's explicit six-repository instruction. See [docs/SIX_REPOSITORY_INTEGRATION.md](docs/SIX_REPOSITORY_INTEGRATION.md). Federation remains a protocol package only; Main owns all runtime identity, authorization, persistence, delivery and Blogger media references.
