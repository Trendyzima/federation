# AT Protocol interoperability profile (library boundary)

**Status:** isolated validation primitives only. This file does not claim a connected Bluesky/AT Protocol client, PDS, relay, AppView, feed-generator service, labeler service, account migration or production interoperability.

## Ownership

- Main (blogger-and-GitHub-) remains the sole Testagram identity, authorization, moderation, persistence and production HTTP runtime.
- This repository owns dependency-light protocol parsing/normalization and conformance fixtures.
- testagram-api owns versioned public/private API contracts and SDKs.
- Flutter consumes only reviewed Main API contracts.
- No AT Protocol identity is substituted for a Testagram member ID or ActivityPub actor ID.
- No protocol library function may create or merge a Testagram member, store credentials, make network requests, or make a moderation decision.

## Implemented primitives in this change

- DID and DNS-handle shape validation.
- at:// collection/record URI parsing.
- AT label envelope normalization, including optional CID, negation and expiry.
- Feed-generator declaration normalization with credential-free HTTPS endpoint validation.
- Bounded, deduplicated labeler/mute/block preference normalization.

These functions validate input shape. They do not verify DID documents, PLC operations, repository CAR signatures, record CIDs, label signatures, OAuth sessions, endpoint ownership, moderation-service trust or live service health. Callers must not treat normalized input as authenticated.

## Required before any live interoperability

1. Threat model and explicit product decision for opt-in external account linking.
2. DID resolution with DNS rebinding/SSRF protections and bounded response sizes.
3. OAuth authorization-code flow with PKCE, state, issuer validation, exact redirect allowlists and token custody in Main.
4. Repository event/CAR and MST verification, commit/CID validation and key rotation handling.
5. Lexicon validation and safe handling of unknown record types.
6. Feed generator discovery and signed/verified declaration-to-service binding; enforce response bounds and timeout.
7. Label signature verification, issuer trust, expiry/negation ordering, user-selected labeler policy and appeals.
8. User consent, unlink/revocation, export/deletion semantics, block/mute propagation and account recovery.
9. Contract tests against maintained public AT Protocol test fixtures and at least one independent PDS/AppView/labeler/feed-generator implementation.
10. Main route, D1 migration, API contract and Flutter UI implementation with privacy and abuse acceptance.

## Safety rules

- Do not forward Testagram session cookies, Blogger OAuth grants, Google tokens or internal service credentials to an AT service.
- Do not resolve arbitrary endpoints without HTTPS, DNS/IP-range validation, redirect policy, response/time limits and SSRF defenses.
- Do not automatically trust labels or labelers. Labels are annotations from an issuer; user policy determines hide/warn/ignore behavior subject to Testagram's own safety rules.
- A negation retracts the matching issuer/subject/value label; it is not a positive inverse label.
- Expired labels must not be surfaced as active.
- Keep ActivityPub actor URLs, DIDs, handles and immutable Testagram member IDs as separate identifiers.
- External feed results are untrusted candidate record URIs. Main must hydrate them and reapply local privacy, block, deletion and moderation rules before display.
- Never fabricate external engagement, identities, moderation decisions or protocol support.

## Acceptance status

This change is a protocol-library foundation only. Full AT Protocol interoperability remains **not implemented** until every prerequisite above is verified end-to-end.
