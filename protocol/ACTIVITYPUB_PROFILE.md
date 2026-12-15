# Testagram ActivityPub Profile

This document defines the interoperability profile implemented by this package and consumed by the authoritative Testagram Worker.

## Canonical production identifiers

The authoritative Worker configuration sets `FEDERATION_ORIGIN=https://api.flixnet.testagram.site`. Production identifiers therefore use the API origin and immutable Testagram user ID:

- Actor: `https://api.flixnet.testagram.site/ap/actors/{immutable-user-id}`
- Inbox: `https://api.flixnet.testagram.site/ap/actors/{immutable-user-id}/inbox`
- Outbox: `https://api.flixnet.testagram.site/ap/actors/{immutable-user-id}/outbox`
- Followers: `https://api.flixnet.testagram.site/ap/actors/{immutable-user-id}/followers`
- Following: `https://api.flixnet.testagram.site/ap/actors/{immutable-user-id}/following`
- Shared inbox: `https://api.flixnet.testagram.site/inbox`
- WebFinger: `https://api.flixnet.testagram.site/.well-known/webfinger?resource=acct:{username}@api.flixnet.testagram.site`

The human-facing profile and canonical post URLs remain on `https://testagram.site`; they are not the ActivityPub actor origin. Actor identifiers must remain stable across username changes and must never be derived from email addresses.

The package's `buildActor` and `buildNote` helpers retain username-based identifiers for isolated serialization fixtures and generic protocol examples. The production Worker must bind their output to the immutable actor URL above before persistence or delivery; those convenience helper URLs are not the production actor contract.

## Supported public objects

A federated post is an ActivityStreams `Note` derived from a canonical Testagram post. It includes a stable object ID, actor attribution, content, publication timestamp, canonical URL, and explicit public/followers addressing.

Only posts whose effective visibility is public and whose author has enabled federation may be exported. Replies and media must obey the same visibility and moderation rules.

## Inbound processing

1. Enforce request size and content-type limits.
2. Read the raw request body once; validate the HTTP Signature and Digest before parsing JSON.
3. Resolve the signing key from a cached, HTTPS-only actor document. Do not trust a key merely because its keyId string names a known actor.
4. Verify that activity.actor matches the key owner and that Create.object.attributedTo matches activity.actor.
5. Reject replayed activity IDs and stale signed requests.
6. Validate all object URLs, addressing, and type-specific required fields.
7. Apply local block, moderation, and visibility policy before persistence or notification.
8. Persist idempotently and return promptly; do expensive follow-up work asynchronously.

## Outbound delivery

Resolve recipient inboxes from verified remote actors. Reject loopback, private, link-local, reserved, non-HTTPS, and redirecting destinations. Revalidate DNS/IP policy at connection time where the platform permits it. Use bounded timeouts, per-domain rate limits, idempotent jobs and exponential backoff.

Do not deliver the same activity to both an actor inbox and its shared inbox. De-duplicate recipients by inbox URL.

## HTML and media

Remote HTML is untrusted. Sanitize to a narrow allowlist before rendering. Never load remote media automatically without a safe proxy and content-type/size checks. Remote URLs must not be allowed to access internal network resources.


## Nested conversation replies

For a reply Note, `inReplyTo` MUST identify the immediate parent ActivityPub object, not always the original top-level post. This preserves reply-to-reply structure across compatible servers. The Testagram Worker separately retains the canonical root post key for local conversation lookup, privacy checks and moderation. Each nested object remains subject to the root post's effective visibility and the author's federation setting. Do not flatten nested replies or infer parentage from message text.

 
## Mastodon instance interoperability

Testagram interoperates with existing Mastodon instances through ActivityPub. Members can discover and follow remote Mastodon handles; accepted remote public Create and Update activities are imported into the member's followed feed. Testagram posts explicitly shared by a member are exported as ActivityPub Create, Update and Delete activities to accepted followers on Mastodon and other compatible instances.

Mastodon Document attachments may represent image, video or audio media. Attachments are metadata-only at protocol level, bounded, MIME/type checked and HTTPS validated. The production runtime never automatically fetches remote media for feed rendering. Member-initiated imports require public visibility, rights confirmation and verified upload into the importing member's own Blogger blog. Private/followers-only content is never copied into public Blogger storage or exported as public activity.

## Canonical profile-photo synchronization

- The authoritative Testagram Worker owns avatar selection, Blogger ownership verification, persistence and fallback resolution. The protocol package never uploads or hosts member profile photos.
- The Worker resolves the current member image from `member_profile_branding.avatar_url`, falling back to the Google identity image only when no custom photo is selected.
- Every actor-document response serializes that current URL as the ActivityStreams `icon` Image. A photo edit must not change the actor ID, inbox/outbox/followers/following URLs, public-key owner or key history.
- The Worker should send an ActivityStreams `Update` containing the refreshed actor document to accepted followers after a successful profile-photo edit. Actor documents and discovery caches must not indefinitely retain the previous icon.
- Avatar URLs are presentation metadata only. They do not affect actor identity, authorization, ranking or visibility. Only HTTPS image URLs from the authoritative runtime are accepted.
