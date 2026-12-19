# Six-repository Federation boundary

This repository remains a protocol library and conformance suite, never an independently deployed Federation API/service.

Main (`blogger-and-GitHub-`) owns identity, authorization, public API, D1, posts, media metadata, consent, inbox/outbox routes, durable jobs and delivery. Blogger is the canonical binary host for eligible public member media.

Federation accepts only Main-authorized, explicitly public and verified Blogger media references. It serializes protocol metadata and URLs; it never fetches, copies, transforms, caches, re-hosts or stores media binaries. It must not own a second identity store, API, database, queue, worker deployment or VPS.

Private messages, private communities, followers-only media, blocked/deleted/moderated content and encrypted-only media are never federated. Main performs all visibility, ownership, consent, moderation and deletion checks before calling this package.

The former three-repository allowlist is expanded by explicit owner instruction to six repositories: Main, Flutter, API contracts, Actions Rank, Federation and CDN compatibility tooling. This does not change Federation's protocol-only role.


## Blogger onboarding boundary

Federation does not participate in Testagram or Google account creation, Blogger OAuth consent, inbox notifications, blog discovery or synchronization. Main remains the sole identity and authorization authority. Federation receives only Main-authorized public protocol objects and must never request or store Google/Blogger credentials.
