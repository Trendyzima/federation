# Testagram Federation

> **Repository tag: `TESTAGRAM-FEDERATION`** — ActivityPub protocol primitives, serialization, parsing and conformance tests only. Production identity, persistence, inbox/outbox routes and delivery remain in `Trendyzima/blogger-and-GitHub-`.


## Canonical Testagram repository allowlist — do not substitute repositories

This README belongs to the exact repository **`Trendyzima/federation`**, permanently tagged **`TESTAGRAM-FEDERATION`**.

Reusable ActivityPub protocol package: serialization, parsing, signature primitives, validation, fixtures and conformance tests. It does not own Testagram member identity, production routes, inbox/outbox persistence, delivery queues, moderation, or deployment.

The complete and exclusive three-repository Testagram workstream is:

1. **[Trendyzima/blogger-and-GitHub-](https://github.com/Trendyzima/blogger-and-GitHub-) — `TESTAGRAM-MAIN`**: production application/runtime authority.
2. **[Trendyzima/actions-rank](https://github.com/Trendyzima/actions-rank) — `TESTAGRAM-ACTIONS-RANK`**: GitHub Actions integration contract and CI guard only.
3. **[Trendyzima/federation](https://github.com/Trendyzima/federation) — `TESTAGRAM-FEDERATION`**: reusable ActivityPub protocol package only.

**Repository-selection rule:** When the project owner says “Testagram”, “the three repos”, “these repositories”, or asks to continue, audit, upgrade, merge or deploy this project, use only those three exact `Trendyzima/` repository names. Never select a repository by a similar name, search-result ranking, README mention, dependency, fork, archive, or prior conversation. In particular, do not substitute `testagram-api`, `Testagram-backend-`, `Testagram-data-centre-`, `testagram-flutter-client-`, `cdn-`, `federated-content`, or `the-algorithm`. Those are outside this owner-approved three-repository scope unless the owner explicitly changes this allowlist.

**Change ownership:** Implement product/runtime changes in Main; protocol-only changes in Federation; cross-repository assertions and immutable source pins in Actions Rank. Actions Rank must never become a second runtime. Federation must never become a separate production service by assumption. Main alone controls production domains, Worker/D1 release and runtime authorization. Member Blogger publishing remains decentralized: each member publishes to their own authorized Blogger blog.

Before every repository operation, verify the exact owner/name, default branch and current commit. Before merging, inspect the complete diff and current-base CI. Never infer production deployment from CI success. Do not rotate or replace existing production secrets as part of routine repository work.

The canonical ownership policy is also maintained in [Main's repository ownership document](https://github.com/Trendyzima/blogger-and-GitHub-/blob/main/docs/REPOSITORY-OWNERSHIP.md). If this link or the allowlist conflicts with an old branch, stale PR, or another repository's documentation, this exact three-repository allowlist and the project owner's explicit instruction take precedence.

A reusable, Cloudflare-Workers-compatible ActivityPub protocol package for Testagram.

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
