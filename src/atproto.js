function boundedString(value, field, max = 2048) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(`Invalid ${field}`);
  }
  return value.trim();
}

export function normalizeAtprotoDid(value) {
  const did = boundedString(value, "DID", 2048);
  if (!/^did:[a-z0-9]+:[A-Za-z0-9._:%-]+$/.test(did)) throw new TypeError("Invalid DID");
  return did;
}

export function normalizeAtprotoHandle(value) {
  const handle = boundedString(value, "AT Protocol handle", 253).toLowerCase().replace(/\.$/, "");
  if (handle.length > 253 || !handle.includes(".") ||
      handle.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
    throw new TypeError("Invalid AT Protocol handle");
  }
  return handle;
}

export function parseAtprotoUri(value) {
  const raw = boundedString(value, "AT URI", 4096);
  if (!raw.startsWith("at://") || raw.includes("?") || raw.includes("#")) throw new TypeError("Invalid AT URI");
  const parts = raw.slice(5).split("/");
  if (parts.length !== 3 || parts.some(part => !part)) throw new TypeError("AT URI must identify a collection record");
  const authority = parts[0].startsWith("did:")
    ? normalizeAtprotoDid(parts[0])
    : normalizeAtprotoHandle(parts[0]);
  const collection = parts[1];
  const rkey = parts[2];
  if (!/^[a-zA-Z0-9]+(?:\.[a-zA-Z0-9-]+){2,}$/.test(collection)) throw new TypeError("Invalid AT collection NSID");
  if (!/^[A-Za-z0-9._~:-]{1,512}$/.test(rkey)) throw new TypeError("Invalid AT record key");
  return { uri: `at://${authority}/${collection}/${rkey}`, authority, collection, rkey };
}

/**
 * Validate and normalize an AT Protocol label envelope.
 * This validates shape and lifecycle metadata only; it does not claim to verify
 * the label's cryptographic signature or the labeler's DID document.
 */
export function normalizeAtprotoLabel(value, now = Date.now()) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid AT label");
  const src = normalizeAtprotoDid(value.src);
  const uri = typeof value.uri === "string" && value.uri.startsWith("at://")
    ? parseAtprotoUri(value.uri).uri
    : normalizeAtprotoDid(value.uri);
  const val = boundedString(value.val, "label value", 128);
  if (!/^[a-z][a-z-]{0,126}[a-z]$/.test(val) && !/^[a-z]$/.test(val)) throw new TypeError("Invalid label value");
  if (value.ver !== undefined && value.ver !== 1) throw new TypeError("Unsupported AT label version");
  const cts = boundedString(value.cts, "label timestamp", 64);
  const created = Date.parse(cts);
  if (!Number.isFinite(created)) throw new TypeError("Invalid label timestamp");
  const result = { ver: 1, src, uri, val, cts: new Date(created).toISOString() };
  if (value.cid !== undefined) result.cid = boundedString(value.cid, "label CID", 256);
  if (value.neg !== undefined) {
    if (typeof value.neg !== "boolean") throw new TypeError("Invalid label negation");
    if (value.neg) result.neg = true;
  }
  if (value.exp !== undefined) {
    const exp = boundedString(value.exp, "label expiry", 64);
    const expiry = Date.parse(exp);
    if (!Number.isFinite(expiry) || expiry <= created) throw new TypeError("Invalid label expiry");
    result.exp = new Date(expiry).toISOString();
    result.expired = expiry <= now;
  }
  return result;
}

/**
 * Normalize a public feed-generator declaration. Endpoint ownership, DID
 * resolution, record signature/CID and live service health are separate checks.
 */
export function normalizeAtprotoFeedGenerator(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid feed generator declaration");
  const uri = parseAtprotoUri(value.uri);
  if (uri.collection !== "app.bsky.feed.generator") throw new TypeError("Not an AT feed-generator record");
  const did = normalizeAtprotoDid(value.did);
  const serviceEndpoint = boundedString(value.serviceEndpoint, "feed generator endpoint", 2048);
  let endpoint;
  try { endpoint = new URL(serviceEndpoint); } catch { throw new TypeError("Invalid feed generator endpoint"); }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.hash) {
    throw new TypeError("Feed generator endpoint must be a credential-free HTTPS URL");
  }
  const displayName = boundedString(value.displayName, "feed display name", 24);
  const description = value.description == null ? "" : boundedString(value.description, "feed description", 300);
  return { uri: uri.uri, did, serviceEndpoint: endpoint.href, displayName, description };
}

export function normalizeAtprotoModerationPreferences(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid AT moderation preferences");
  const uniqueDids = (items, field) => {
    if (items === undefined) return [];
    if (!Array.isArray(items) || items.length > 100) throw new TypeError(`Invalid ${field}`);
    return [...new Set(items.map(normalizeAtprotoDid))];
  };
  return {
    labelers: uniqueDids(value.labelers, "labeler list"),
    mutedAccounts: uniqueDids(value.mutedAccounts, "muted account list"),
    blockedAccounts: uniqueDids(value.blockedAccounts, "blocked account list")
  };
}
