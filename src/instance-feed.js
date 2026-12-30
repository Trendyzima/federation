import { normalizeMastodonMediaAttachments } from "./index.js";

function httpsUrl(value, field, allowedDomain) {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) throw new TypeError("Invalid " + field);
  let url;
  try { url = new URL(value); } catch { throw new TypeError("Invalid " + field); }
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) throw new TypeError("Unsafe " + field);
  if (allowedDomain && url.hostname.toLowerCase() !== allowedDomain) throw new TypeError("Non-local " + field);
  return url.href;
}

function boundedText(value, field, max) {
  if (typeof value !== "string" || value.length > max) throw new TypeError("Invalid " + field);
  return value;
}

/**
 * Normalize a Mastodon-compatible public local timeline response.
 *
 * This is a pure adapter: it performs no network requests, does not persist
 * content, and deliberately leaves HTML sanitization to the consuming runtime.
 * Callers must request the provider's local-only public timeline and must
 * sanitize `content_html` before rendering.
 */
export function normalizeMastodonPublicTimeline(value, options = {}) {
  if (!Array.isArray(value) || value.length > 100) throw new TypeError("Invalid public timeline response");
  const domain = String(options.instanceDomain || "").trim().toLowerCase();
  if (!/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(domain) || domain.includes("..")) throw new TypeError("Invalid instance domain");
  const now = Number.isFinite(options.now) ? Number(options.now) : Date.now();
  const maxAgeDays = Number.isInteger(options.maxAgeDays) ? Math.min(30, Math.max(1, options.maxAgeDays)) : 14;
  const limit = Number.isInteger(options.limit) ? Math.min(40, Math.max(1, options.limit)) : 20;
  const seen = new Set();
  const posts = [];
  for (const status of value) {
    if (!status || typeof status !== "object" || Array.isArray(status)) continue;
    if (status.visibility !== "public" || status.reblog || status.sensitive === true) continue;
    if (status.in_reply_to_id) continue;
    const account = status.account;
    if (!account || typeof account !== "object") continue;
    try {
      const canonicalUrl = httpsUrl(status.url, "status URL", domain);
      const actorUrl = httpsUrl(account.url, "actor profile URL", domain);
      const id = boundedText(String(status.id || ""), "status id", 128);
      if (!id || seen.has(canonicalUrl)) continue;
      const published = new Date(status.created_at);
      if (!Number.isFinite(published.getTime()) || published.getTime() > now + 5 * 60_000 || published.getTime() < now - maxAgeDays * 86400_000) continue;
      const contentHtml = boundedText(String(status.content || ""), "status content", 20_000);
      const handle = boundedText(String(account.acct || account.username || ""), "account handle", 160);
      const handleDomain = handle.includes("@") ? handle.split("@").pop().toLowerCase() : domain;
      if (handleDomain !== domain) continue;
      const author = boundedText(String(account.display_name || account.username || handle), "account display name", 160);
      if (!handle || !contentHtml.trim()) continue;
      const avatarUrl = account.avatar ? httpsUrl(account.avatar, "avatar URL") : "";
      const attachments = normalizeMastodonMediaAttachments(status.media_attachments || []);
      seen.add(canonicalUrl);
      posts.push({
        id: canonicalUrl,
        provider_id: id,
        source: "mastodon-public-instance",
        instance_domain: domain,
        canonical_url: canonicalUrl,
        actor_url: actorUrl,
        handle: handle.includes("@") ? "@" + handle.replace(/^@+/, "") : "@" + handle + "@" + domain,
        author,
        avatar_url: avatarUrl,
        content_html: contentHtml,
        published_at: published.toISOString(),
        attachments
      });
      if (posts.length >= limit) break;
    } catch {
      // A malformed remote status is skipped without failing the whole page.
    }
  }
  return posts;
}
