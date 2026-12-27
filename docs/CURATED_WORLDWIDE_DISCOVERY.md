# Curated worldwide instance discovery

The product's instance directory is deliberately limited to these 15 candidates. This is a discovery shortlist, not a claim that every candidate is online at all times and not a network-wide allowlist for ActivityPub delivery.

| Instance | Region | Software family |
|---|---|---|
| mastodon.social | Global | Mastodon |
| pixelfed.social | Global | Pixelfed |
| pixelfed.tokyo | East Asia | Pixelfed |
| lemmy.world | Global | Lemmy |
| infosec.exchange | North America | Mastodon |
| mstdn.jp | East Asia | Mastodon |
| mstdn.social | Global | Mastodon |
| mas.to | Europe | Mastodon |
| hachyderm.io | North America | Mastodon |
| mastodon.online | Global | Mastodon |
| fosstodon.org | North America | Mastodon |
| misskey.io | East Asia | Misskey |
| social.vivaldi.net | Europe | Mastodon |
| fedibird.com | Japan | Fedibird |
| peertube900.pocketnet.app | Europe | PeerTube |

## Runtime behavior

- Main is the only place that performs user-facing instance discovery. It accepts a lookup only when the normalized hostname is in the 15-entry set.
- Every selection triggers a live HTTPS metadata probe. A candidate is not described as healthy, active or recommended merely because it appears in this static list.
- A healthy result requires a reachable instance metadata or NodeInfo document. Usage counts are shown only when the remote server publishes them; missing usage data is not fabricated.
- Peer lists are informational and are intersected with the same 15-entry set. No recursive crawl, broad peer enumeration or automatic follow occurs.
- The directory cap does not restrict resolving an actor by its WebFinger handle, receiving an ActivityPub delivery from a known remote actor, or sending delivery to a remote follower. Those are protocol operations, not directory discovery.
- A server that fails a live probe is not recommended in that session. Do not silently replace it with an unreviewed domain.

## Media and profile invariants

- Remote actor identities remain remote; they are not created as local user accounts.
- Remote post attachments retain their exact origin URL and attribution. Main stores bounded metadata only.
- No federation import job may copy remote media into Blogger. No CDN or VPS route may proxy or persist remote attachment bytes.
- Profile rendering must expose the actor handle and instance domain, and provide a canonical actor link.
- This repository supplies protocol and validation logic. It is not the product database, user-facing discovery directory, or media store.

## Public directory references

The shortlist was seeded from public instance activity snapshots and directory listings, not a static promise of uptime:
- https://fedidb.org/
- https://fediverse.observer/

The Main Worker performs a fresh metadata reachability probe before showing a candidate as reachable in the UI.
