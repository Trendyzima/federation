# Testagram eight-repository integration

Federation is a protocol library and conformance suite. It is not an independently deployed service.

The eight-repository system consists of Main (`blogger-and-GitHub-`), Flutter (`testagram-flutter-client-`), API contracts (`testagram-api`), Actions Rank (`actions-rank`), Federation (this repository), CDN compatibility (`cdn-`), ranking research (`the-algorithm`) and Community Notes (`communitynotes`).

Main owns canonical member identity, stable actor mapping, local posts, visibility, blocks, moderation, D1, inbox/outbox routes and delivery orchestration. Federation provides serialization/parsing primitives and protocol fixtures only. No standalone API, database, VPS or secrets.

Only explicitly public and eligible content may be federated. Private, followers-only, blocked, deleted or moderated content must not be exported. Remote input is untrusted and must be sanitized, bounded, authenticated, deduplicated and ownership-checked. Remote engagement is never fabricated. Blogger media binaries remain at their canonical Blogger origin; federation shares authorized references, not copied binaries.
