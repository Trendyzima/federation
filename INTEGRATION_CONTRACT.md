# Testagram Federation Integration Contract

> **Repository tag: `TESTAGRAM-FEDERATION`** — protocol library and conformance suite; not an independently deployed service.

## Authority

The production runtime is exclusively `Trendyzima/blogger-and-GitHub-`. Federation code in this repository is imported as a protocol library and must not be deployed as an independent service.

| Concern | Owner |
|---|---|
| Member identity, login, username and profile ownership | `blogger-and-GitHub-` |
| Canonical member/editorial posts and visibility | `blogger-and-GitHub-` |
| Moderation, blocks, reports and deletion | `blogger-and-GitHub-` |
| Local account/profile/post state, member consent, moderation and Blogger ownership | `blogger-and-GitHub-` |
| Current D1-backed federation routes and queue | Main Worker (transitional implementation only) |
| Reference signed inbox/outbox processing and delivery-state conformance | `federated-content` (Go reference implementation; not production runtime) |
| Production ActivityPub inbox/outbox execution, durable state and delivery | `blogger-and-GitHub-` Main Worker (sole production authority) |
| Feed ranking and member personalization | `blogger-and-GitHub-` |
| Portable ActivityPub/WebFinger protocol core, parsing, validation and conformance | `federation` (independent runtime not yet deployed) |
| Scheduled repository checks and organic editorial orchestration | `actions-rank` |

## Ten-repository integration boundary

The canonical Blueski/Testagram platform comprises exactly these ten authoritative integrated repositories:

| Repository | Responsibility | Runtime authority |
|---|---|---|
| `Trendyzima/blogger-and-GitHub-` | Main webapp, sole production runtime, identity, authorization, D1, publishing, feeds, media lifecycle and deployment | Sole product/runtime authority |
| `Trendyzima/testagram-flutter-client-` | Android client consuming reviewed Main APIs | Client only |
| `Trendyzima/testagram-api` | OpenAPI, schemas, SDKs, route inventory and compatibility contracts | Contract authority; no runtime |
| `Trendyzima/actions-rank` | Cross-repository CI, integration orchestration and offline ranking evaluation | Automation/control plane only |
| `Trendyzima/federation` | Portable ActivityPub/WebFinger protocol core, remote activity lifecycle contracts and conformance tests | Protocol core; independent runtime not yet deployed |
| `Trendyzima/cdn-` | Blogger-origin media compatibility and delivery fixtures | Compatibility tooling only; no permanent media origin |
| `Trendyzima/the-algorithm` | Ranking research and deterministic offline components | Research/evaluation only |
| `Trendyzima/communitynotes` | Community Notes research, scoring and offline evaluation | Research/evaluation only; Main owns product records |
| `Trendyzima/Testagram-backend-` | Bounded temporary video-feed ingestion/injection/staging worker | Restricted staging role only; never a competing general backend |
| `Trendyzima/federated-content` | Go reference implementation for signed inbox/outbox processing, remote activity lifecycle and delivery-state conformance | Reference/conformance only; no independent production runtime or local identity authority |

The product webapp and public domains are owned by Main: `https://blueski.top`, `https://www.blueski.top`, and `https://api.blueski.top`. Each member publishes through their own connected Blogger blog; no central Blogger publishing account may replace per-member ownership. **Cloudflare is supporting infrastructure, not the federation core or its durable authority.** The current Main Worker/D1 deployment still hosts federation routes and a D1-backed outbox; this is transitional and must not be described as the target. The target is a provider-neutral federation core and independently durable remote-activity store that continue operating if Cloudflare Workers, Queues or D1 are unavailable. Cloudflare may provide edge routing, rate limiting, safe metadata caching and optional payload-free wake signals. This independent runtime/storage cutover has not yet been deployed or verified.

The VPS worker is restricted to the explicitly bounded temporary video-feed staging role. It is not the permanent media origin, identity authority, database owner, public API, general-purpose backend, or CI runner. Temporary staging data must expire and be reclaimed within the approved short retention window; Main remains authoritative and must continue operating when the worker is unavailable. Blogger remains the durable binary host for member-owned media.

`Trendyzima/Testagram-data-centre-` is auxiliary read-only lifecycle/recovery conformance support outside the ten. It is not a platform organ or mesh receiver. `federation` owns portable protocol primitives; `federated-content` owns the Go reference processing and conformance surface; Main owns production execution, authorization and durable state.
 
## GitHub + Cloudflare hybrid delivery boundary

The protocol package remains runtime-neutral. The hybrid delivery implementation is owned by Main:

- Main's D1 `federation_delivery_jobs` table is the durable outbox and sole delivery-state authority.
- An optional Cloudflare Queue binding named `FEDERATION_DELIVERY_QUEUE` carries only a versioned wake-up hint; it never carries ActivityPub payloads, inbox URLs, member IDs, Blogger URLs, credentials or media bytes.
- The Worker Queue consumer wakes the same atomic D1 dispatcher used by the existing scheduled recovery path. Queue and scheduled execution must share the same D1 conditional claim to prevent duplicate sends.
- A Queue send failure cannot fail local publishing or discard the D1 outbox row. The scheduled dispatcher remains the recovery mechanism during Queue outages or quota exhaustion.
- GitHub webhooks, Actions and repository dispatches coordinate repository contracts, CI, releases and metadata-only acknowledgments. They are not invoked for every ActivityPub recipient and are not the live delivery runtime.
- No webhook endpoint is registered, replaced or overwritten by the protocol package. No separate federation service, database, identity authority or delivery queue is introduced here.
- The Queue resource and Wrangler bindings are infrastructure prerequisites. Source code that accepts an optional binding does not prove that the Queue exists, is configured or is live.

Acceptance must distinguish durable local acceptance, Queue wake-up, remote HTTP delivery and remote interoperability. A Queue acknowledgment is not proof that Mastodon accepted an activity. Only a verified 2xx response from the recipient inbox is recorded as successful delivery.

## Permanent identity and privacy contract

- The main Testagram runtime is the sole owner of the permanent Testagram user ID and account lifecycle.
- ActivityPub actor IDs and actor URLs must remain stable for the lifetime of that Testagram user, including when the member changes their email address or username.
- Protocol builders accept an explicit canonical same-origin `actorUrl`; the main runtime must supply its immutable actor URL for every production actor, Note attribution and outgoing activity. Username-derived actor URLs remain only a backward-compatible generic default.
- WebFinger resolves the member's current handle to the already-existing stable actor URL; it must not create a new actor identity.
- Email is a private authentication, verification and recovery attribute. It must never be used as an ActivityPub actor ID, public actor URL, WebFinger identifier, public-key identifier, or ranking identity.
- Federation protocol code must not create, merge, or reassign Testagram users. It consumes the canonical identity and actor mapping supplied by the main runtime.
- Public profile fields and ActivityPub serialization must not expose login or recovery email unless a separate explicit product feature and member consent authorize that disclosure.

## Non-negotiable safety rules

1. Federation is opt-in per account and per post. Only explicitly public content may be exported.
2. Private, followers-only, blocked, deleted, moderated, or otherwise restricted content must never be sent to remote servers.
3. Remote content is untrusted input. Escape/sanitize HTML before rendering; never execute remote markup or links as trusted application code.
4. Inbound activities are authenticated, bounded, deduplicated by activity ID, and checked against actor/object ownership.
5. Follow requests require explicit policy handling; remote follows do not grant access to private Testagram content.
6. Outbound delivery is queued by the main runtime, retried with bounded exponential backoff, and deduplicated. A failed remote server must not block local publishing.
7. Undo, Delete, block, unfollow, and account suspension must propagate where appropriate. Remote deletion is best-effort and must not resurrect local content.
8. No likes, boosts, follows, replies, or other engagement are fabricated.
9. Editorial content follows the existing human-approval and dual-switch rules. Federation does not bypass them.
10. This repository must not add a VPS, independent API, D1 database, member identity system, or production secrets.

## Blogger media storage and reference boundary

- Blogger remains the canonical permanent binary host for Testagram-authored public images and videos. The main runtime owns local-file selection, the shared media picker/orchestrator, upload lifecycle, synchronization, upload-status reconciliation and owner verification.
- Supported image ingestion uses Blogger's documented **Post using email (Mail2Blogger)** feature: the authenticated Testagram Worker receives a bounded local image, sends it to the member's encrypted Blogger email-to-post address through the Gmail API's `gmail.send` scope, then reconciles the uniquely marked Blogger draft. Gmail acceptance is only a delivery receipt; the main runtime may attach the image only after the exact Blogger draft and Blogger-hosted image pass provider and connected-blog ownership verification.
- Video ingestion remains through Blogger's supported native editor. Testagram prepares a metadata-only Blogger draft; the member inserts the local video in Blogger, saves it and returns for exact-post synchronization and verification. Testagram must not send video files as Mail2Blogger attachments or claim that the video was uploaded by Testagram.
- The main runtime must attach only owner-verified Blogger media references. A local object URL, Gmail receipt, prepared video draft, or unverified provider response is never a publishable attachment. D1 stores lifecycle, ownership and media-reference metadata only; it does not store media bytes.
- Testagram does not send raw file bytes through an undocumented Blogger REST upload endpoint. Mail2Blogger image ingestion and the Blogger video editor are the supported provider paths; the main runtime must not invent private editor endpoints, replay browser cookies or introduce a competing binary store.
- This repository consumes media references as protocol data only. It must not fetch, copy, transform, cache permanently, or re-host Blogger media binaries.
- Federation exports only verified public media attached to explicitly public posts. Private, followers-only, blocked, deleted, moderated, private-community or encrypted-only media must never be federated. Inbound public attachments remain at their originating instance and are never imported or re-hosted by the Testagram runtime. The federation protocol library remains metadata-only: it parses attachment type, mediaType, URL and attribution but never fetches, copies, transforms, caches or re-hosts binaries. The runtime enforces HTTPS-only remote URL validation, redirect rejection, bounded streaming, signature/MIME checks, owner/blog idempotency, and verified provider reconciliation. Imported copies retain original actor/object/media attribution and are not represented as the remote author's own Blogger assets. Unimported attachments remain remote references.

## Interoperability baseline

- ActivityPub actor, inbox, outbox, Note, Create, Update (actor and Note), Follow, Accept, Reject, Undo, Delete, Like, Announce, Hashtag tags, and shared inbox behavior.
- WebFinger discovery for `acct:username@api.blueski.top`, resolving to the immutable actor at `https://api.blueski.top/ap/actors/{immutable-user-id}`; the human-facing profile remains on `https://blueski.top`.
- HTTP Signatures using RSA-SHA256 compatibility, with strict date and Digest validation.
- HTTPS-only remote actor and delivery URLs.
- Public addressing uses `https://www.w3.org/ns/activitystreams#Public`; followers are addressed through the actor's followers collection.

## Integration acceptance

The main runtime may enable federation only after it has:
- a stable canonical actor URL derived from the existing Testagram profile;
- per-account federation settings and public-key lifecycle;
- inbox/outbox/followers/following/WebFinger routes;
- persistent remote actor, follow, activity-idempotency and delivery-job records;
- authenticated inbound processing and SSRF-safe outbound delivery;
- moderation/block/delete/visibility enforcement;
- retry, dead-letter, observability, retention, recovery and deletion tests;
- conformance tests using this package.

Until those runtime checks pass, federation remains disabled in production.


## HTTP signature interoperability

- Verify both draft-cavage HTTP Signatures and RFC9421 HTTP Message Signatures.
- Use legacy signatures first for broad Fediverse compatibility; retry RFC9421 on HTTP 400/401 for Mastodon 4.7+ compatibility.
- Authorized Fetch GETs must be signed, with RFC9421 fallback when a remote instance rejects the legacy form.
- Legacy POST requests include the signed SHA-256 `Digest`; RFC9421 POST requests include a signed RFC9530 `Content-Digest`.
- RFC9421 verification and signing support `rsa-v1_5-sha256` and `ed25519`; the runtime must publish the matching public-key type and select the algorithm recorded by the signature. Key rotation and revoked-key policy remain runtime responsibilities.
- Authorized Fetch GET signatures do not require a synthetic empty-body `Content-Digest`. If a GET signature explicitly covers `content-digest`, the header must be present and verified. POST signatures must cover and verify `Content-Digest`.

## Update and edit interoperability

- Inbound `Update` activities may update only the signing actor's own Person/Service/Application/Organization document or a Note whose `attributedTo` matches that actor.
- Actor profile updates must preserve actor ID and public-key ownership; they must not permit an actor to replace another actor's identity or keys.
- Note updates retain the original Note ID so Mastodon edits the existing status instead of creating a duplicate.
- The main runtime decides whether the updated Note remains public. A visibility downgrade immediately removes the imported body and attachments from public Testagram feeds.
- Re-publishing a changed Blogger post emits `Update` to accepted followers; unchanged content is not re-delivered.

## Nested reply interoperability

The ActivityPub profile preserves the immediate parent in each reply Note's `inReplyTo` field. A reply to a reply points to that reply's stable ActivityPub object ID; the main Testagram Worker separately stores the root conversation anchor in D1. This allows recursive conversation rendering without turning this repository into a persistence or runtime owner. Public visibility, account federation settings, blocks, moderation and Delete propagation continue to be enforced by the main runtime.


## Remote Fediverse media references (v111)

- Inbound remote-media import is disabled in the authoritative Testagram runtime. Retired import/status/complete endpoints return HTTP 410; no importer, background job, retry queue or reconciliation process may fetch remote attachment bytes or upload them to Blogger.
- Remote ActivityPub attachments are preserved as exact canonical HTTPS references with source actor, object ID, canonical post URL and bounded descriptive metadata. This protocol package never fetches, copies, transforms, proxies, caches or re-hosts those binaries.
- Rights confirmation does not create a media-copy exception. A member may follow, bookmark, quote or share the original remote post while preserving its canonical source and attribution; the binary remains on the originating server.
- Private messages, followers-only objects, private communities, encrypted attachments, deleted content and restricted media must never be exposed as public attachments or copied into Blogger storage.
- Cloudflare D1 may retain bounded actor/object/attachment metadata and delivery state only. The CDN is static-application-assets-only; neither it nor the VPS is a remote media origin or byte cache.

## Mastodon media interoperability

- Mastodon REST image, video, gifv and audio attachment metadata can be normalized to ActivityPub Image or Document objects without fetching binaries.
- Inbound ActivityPub Create and Update Notes validate bounded attachment counts, HTTPS URLs, media MIME types and attachment names.
- Public outbound Notes may include bounded HTTPS media references. The production runtime may export owner-verified public Blogger-hosted image/video references. Legacy, explicitly member-authorized external video links may be serialized as references only; they are not Testagram uploads or canonical media. Unverified, private, unlisted, deleted, blocked or non-embeddable YouTube videos are excluded.
- Remote Mastodon and Misskey media remains a source-attributed canonical reference at the originating server. Redistribution-rights confirmation does not enable import or re-hosting.
- Mastodon imports and exports use ActivityPub actor discovery, follows, signed Create/Update/Delete activities and the durable Testagram delivery queue. This protocol package does not become a separate runtime or store media bytes.


## Mastodon hashtag interoperability

- Outbound public and followers-only Notes may carry ActivityStreams `tag` entries with `type: Hashtag`, a canonical HTTPS Testagram topic URL and a normalized `#name`.
- The package accepts at most 30 unique Unicode letter/number/underscore tags, normalizes NFKC and case-insensitive duplicates, and rejects malformed names.
- Inbound Create and Note Update activities validate tag type, name, HTTPS href, maximum count and duplicate names before the authoritative runtime persists them.
- The production Worker derives outbound tags from the member-owned Blogger post labels and authored hashtags. It does not change the post's Blogger ownership, canonical URL, visibility or source attribution.
- Hashtag follows, mutes, discovery ranking and topic persistence remain owned by the authoritative Testagram Worker; the protocol package does not create a second social graph.


## External video references — legacy metadata only

- Testagram-authored video binaries are stored in the member's own connected Blogger blog after the member completes Blogger's native editor upload and Main verifies the exact post/player reference.
- Testagram-authored YouTube upload sessions are retired. This protocol package must not request YouTube upload scopes, create upload jobs, or represent YouTube as a media destination.
- A pre-existing, explicitly member-authorized external video URL may be serialized as an ActivityStreams `Video` reference with stable Testagram actor attribution. It must not include copied bytes, a substitute `contentUrl`, a Worker/CDN proxy URL, or a claim that Testagram hosts the binary.
- This package must not fetch, proxy, cache, download, transform or re-host external video media. External references remain attributed to their originating actor/provider and are never a fallback for missing Blogger media.

## Canonical profile avatar contract

- `blogger-and-GitHub-` is the sole owner of profile-photo selection, member-owned Blogger verification, D1 persistence, fallback resolution and cache invalidation.
- The canonical display field is `avatar_url`; protocol code consumes it as current presentation metadata and must never maintain a separate member avatar store.
- A profile edit preserves immutable actor identity and signing keys while updating the actor document `icon`. The authoritative runtime should deliver an ActivityStreams actor `Update` to accepted followers after a successful photo change.
- Remote avatar references are not automatically downloaded or copied into a member's Blogger library. Profile-photo URLs must be HTTPS and obey the existing privacy and moderation boundaries.


## Remote media storage and rendering boundary

- Remote ActivityPub `Image`, `Video`, `Audio` and `Document` attachments remain origin-hosted by default.
- Runtime persistence is limited to canonical HTTPS source references and bounded metadata: MIME type, attachment type, alt text/name, safe dimensions and blurhash where supplied. Do not persist remote media bytes in D1, KV, R2, Cache API, Durable Objects, a CDN proxy or a VPS staging store.
- Inbox processing, actor discovery, feed reads and ordinary timeline rendering must never fetch remote media bytes. Media is requested directly by the viewer's browser only after an explicit action; send no referrer and never execute remote HTML or iframe attachments.
- Keep the ActivityStreams wire representation standard. Do not wrap `attachment` objects in a Blueski-specific media envelope or rewrite their source URLs to a Blueski host.
- No remote-media copy path is supported. A member can follow, bookmark or share the original post; the attachment remains at the remote origin and retains source attribution.
- If the origin denies hotlinking, expires the URL or is unavailable, show a source-unavailable state and link to the canonical post where safe. Do not silently mirror the binary.

## Internal signed webhook event contract

The library exposes a versioned, metadata-only HMAC webhook envelope for internal Blueski component events. This is separate from standard ActivityPub delivery to remote Fediverse servers. Receivers verify exact raw request bytes, a five-minute timestamp window, header/envelope event-ID equality and strict schema, then durably deduplicate the event ID before acknowledging. See `docs/webhook-event-contract.md`. Cloudflare Queues are optional wake-up accelerators only; GitHub Actions is a low-volume repository control plane, never the live per-action federation runtime.
