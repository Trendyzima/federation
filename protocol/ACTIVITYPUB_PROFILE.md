# Testagram ActivityPub Profile

This document defines the interoperability profile implemented by this package and consumed by the authoritative Testagram Worker.

## Canonical identifiers

- Actor: `https://www.testagram.site/@{username}`
- Inbox: `https://www.testagram.site/@{username}/inbox`
- Outbox: `https://www.testagram.site/@{username}/outbox`
- Followers: `https://www.testagram.site/@{username}/followers`
- Following: `https://www.testagram.site/@{username}/following`
- WebFinger: `https://www.testagram.site/.well-known/webfinger?resource=acct:{username}@testagram.site`

The production runtime must confirm the canonical origin and route mapping before advertising actors. Actor identifiers must remain stable across username changes; the runtime should use an immutable actor ID or permanent redirect strategy.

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
