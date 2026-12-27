# Historical six-repository Federation baseline — superseded

This file is retained only as an audit artifact. Its six-repository allowlist and deployment assumptions are obsolete and must not be used for current planning, implementation, CI acceptance or production decisions.

The current canonical architecture contains ten integrated repositories, as documented in [INTEGRATION_CONTRACT.md](../INTEGRATION_CONTRACT.md). Main owns member identity, local product data and Blogger ownership. The current Cloudflare Worker/D1 federation route and queue are transitional; the target federation core and remote-activity store must be provider-neutral and independently operable without Cloudflare. This historical six-repository document must not be used as the current baseline.

Current production domains are `blueski.top`, `www.blueski.top` and `api.blueski.top`. Blogger remains each member's own publishing and durable public-media origin. The optional Instabox VPS lane is metadata-only, bounded to a four-hour maximum scratch TTL, and is not required for federation, feeds or playback.

Do not revive the historical six-repository allowlist, the old `testagram.site` production-domain assumptions, a separate federation runtime, or a general-purpose VPS backend.