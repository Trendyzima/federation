# Testagram Federation

> **Repository tag: `TESTAGRAM-FEDERATION`** — ActivityPub protocol primitives, serialization, parsing and conformance tests only. Production identity, persistence, inbox/outbox routes and delivery remain in `Trendyzima/blogger-and-GitHub-`.

A reusable, Cloudflare-Workers-compatible ActivityPub protocol package for Testagram.

## Ownership boundary

- `blogger-and-GitHub-` remains the sole authoritative Testagram production runtime and owns member identity, canonical posts, moderation, D1 persistence, feed ranking, and production routes.
- This repository contains protocol primitives, validation, interoperability fixtures, and conformance tests. It is **not** a separately deployed API, VPS service, member database, or identity provider.
- `actions-rank` remains GitHub-Actions-only orchestration and repository contract validation.
- The main runtime decides which Testagram objects are public and eligible for federation. A local member post is never silently made public by this package.

## Protocol scope

The first implementation provides ActivityPub actor, Note, Create, Follow/Accept/Undo builders and strict inbound object validation, plus HTTP Signature verification helpers. It is a protocol library, not a complete federated social network until the main runtime integrates authenticated inbox/outbox routes, persistent follow state, moderation, and retryable delivery.

## Development

Requires Node.js 20 or newer.

```sh
npm test
npm run check
```

No production secrets are stored here. No scheduled workflow publishes content.
