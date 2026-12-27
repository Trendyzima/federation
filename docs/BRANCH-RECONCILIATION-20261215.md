> Historical branch-reconciliation record from 2026-12-15. Its old `flixnet.testagram.site` and `testagram.site` origin assumptions are superseded. Current production identifiers use `https://api.blueski.top`; human-facing profiles and canonical posts use `https://blueski.top`. Do not use this historical note as current routing guidance.

# Federation branch reconciliation — 2026-12-15

## Result

The current `main` branch is the protocol source of truth. The 29 non-main branches were inventoried and compared against `main`. No stale branch was allowed to replace the current package implementation.

The reconciliation preserves the current implementation and records superseded branch heads as merge parents. The resulting tree is based on current `main`; it does not reintroduce older source, declarations, CI or contract snapshots. This is deliberate: the inspected branches either have no commits ahead of `main`, or their useful changes are already present in the current package and their remaining differences are older/incomplete versions.

## Current production boundary

- `Trendyzima/blogger-and-GitHub-` owns Testagram's production federation runtime, account identity, persistence, routes, moderation, visibility, queues, retries and delivery.
- This repository owns only reusable ActivityPub protocol primitives, serialization/parsing, signature helpers, validation, fixtures and conformance tests.
- `Trendyzima/actions-rank` owns cross-repository CI contracts and immutable source pins only.
- Blogger publishing and media ownership remain member-owned in Main; this package handles metadata and protocol representation only.
- Federation's current Worker integration uses the API origin `https://api.flixnet.testagram.site` for immutable actor URLs. The public `testagram.site` WebFinger handle/route is a separate alias/handoff gate. Do not change the actor origin or public route ownership based on an older branch document.

## Branches already behind main

These branches had no commits ahead of current `main`; their tips are already reachable from the current history or have no unique work to merge:

- `docs/canonical-three-repo-allowlist`
- `docs/readme-repo-allowlist-20261215`
- `docs/tag-testagram-federation-scope`
- `feat/http-signature-outbound`
- `feat/infinite-social-conversations-20261208`
- `feature/activitypub-update-support-v1`
- `feature/authorized-fetch-get-signatures-v1`
- `feature/rfc9421-message-signatures-v1`
- `integration/federation-ownership-boundary`
- `profiles/professional-identity-20261208`
- `test/activitypub-actor-blogger-boundary-20261213`

## Diverged branches reconciled against current main

The following branches had commits ahead of `main`, but their intended behavior is already represented by the current source/tests/docs or their remaining version is stale and would regress newer work:

| Branch | Reconciliation decision |
|---|---|
| `ci/validate-package-surface-20261213` | Current main already contains package-root export checks, declaration coverage and Node 20/22 CI. |
| `contract/fediverse-media-ingestion-20261213` | Superseded by the current, more complete media/visibility contract. Do not restore older WebFinger and media-boundary text. |
| `contract/member-owned-youtube-media-20261215` | Member-owned YouTube reference rules are already in the current integration contract; current main also preserves the profile-avatar contract. |
| `docs/align-production-actor-origin-20261213` | Current Main runtime/docs establish API-host actor IDs and the separate public WebFinger handoff. Older partial wording is not authoritative. |
| `docs/blogger-mail2blogger-media-contract-20261212` | Superseded by the current verified Mail2Blogger image path, native Blogger video editor path and source-attributed remote-media rules. |
| `docs/blogger-media-orchestration-boundary-20261212` | Superseded; its older disabled/unsupported upload description must not replace the current member-owned provider contract. |
| `docs/clarify-blogger-media-gateway-20261213` | Older contract wording; current main has stricter no-store gateway, ownership and provider-verification boundaries. |
| `docs/clarify-blogger-media-gateway-v2-20261213` | Older contract wording; current main includes YouTube visibility and profile-avatar rules absent from this branch. |
| `docs/profile-avatar-refresh-contract-20261215` | Source and declarations match current main; current main also retains the profile-photo actor-update regression test and newer documentation. |
| `feat/first-login-blogger-onboarding-20261213` | Ownership-boundary test is already present in current main; no unique protocol implementation to import. |
| `feat/youtube-external-video-attribution-20261213` | Older API snapshot lacks current stable actor URL, Mastodon media/hashtag and Ed25519 contract additions. Current main is the superset. |
| `feature/competitive-social-capabilities-20261214` | Older source/declarations omit current immutable actor URL and Ed25519 support; not safe to merge over current main. |
| `feature/mastodon-media-interop-20261213` | Superseded by current bounded media normalization/export/import-reference behavior and newer signature/identity support. |
| `feature/mastodon-media-interop-20261213-v2` | Superseded by current source and tests; its older declaration and source snapshot would remove newer API guarantees. |
| `fix/rfc9421-empty-query-component-20261213` | Empty-query canonicalization regression is already covered on current main; this branch's source snapshot predates newer signature support. |
| `fix/stable-actor-url-builders-20261214` | Stable same-origin actor URL behavior is already present on current main, with additional current tests and signature support. |
| `fusion/align-three-repo-contracts-20261212` | Superseded by the current canonical repository README and integration contract. |
| `integration/ed25519-rfc9421-get-20261215` | Runtime source and declarations match current main; its test file has no tests absent from main, and its contract omits newer YouTube/avatar guarantees. |

## Verification

- The current `main` commit was inspected directly.
- The current main source exports and TypeScript declarations include stable actor URL builders, Mastodon media normalization, hashtag normalization, external video attribution and RSA/Ed25519 RFC9421 signing/verification.
- Current tests include legacy and RFC9421 signature checks, Authorized Fetch GET, empty-query canonicalization, Ed25519 POST/GET, malformed signature rejection, media bounds, actor URL origin constraints and profile-photo identity preservation.
- Current package-surface tests verify runtime exports against TypeScript declarations.
- The current `Federation protocol checks` GitHub Actions run on `bafbe03d1398723c7ef662ad9d2ce1a8a2a3b9b1` completed successfully.
- This source/CI result does not prove production deployment or live Mastodon/Misskey interoperability. Those remain Main-owned release/acceptance work.

## Safety

Do not deploy this package as a separate service. Do not move production routes, identities, databases, OAuth credentials or delivery jobs into this repository. Do not change DNS, the public WebFinger route owner, production secrets or member signing keys as part of branch reconciliation.
