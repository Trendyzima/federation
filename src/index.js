export const ACTIVITYSTREAMS_PUBLIC = "https://www.w3.org/ns/activitystreams#Public";
export const ACTIVITYPUB_CONTENT_TYPE = "application/ld+json; profile=\"https://www.w3.org/ns/activitystreams\"";
const ACTIVITYSTREAMS_CONTEXT = "https://www.w3.org/ns/activitystreams";
const SECURITY_CONTEXT = "https://w3id.org/security/v1";

function requiredString(value, field, max = 2048) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new TypeError(`Invalid ${field}`);
  }
  return value.trim();
}

export function requireHttpsUrl(value, field = "URL") {
  const raw = requiredString(value, field);
  let url;
  try { url = new URL(raw); } catch { throw new TypeError(`Invalid ${field}`); }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new TypeError(`Unsafe ${field}`);
  }
  return url.href;
}

export function buildActor({ origin, username, displayName, summary = "", publicKeyPem, iconUrl }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{1,63}$/.test(handle)) throw new TypeError("Invalid username");
  const actorId = `${base}/@${encodeURIComponent(handle)}`;
  const key = requiredString(publicKeyPem, "public key", 8192);
  return {
    "@context": [ACTIVITYSTREAMS_CONTEXT, SECURITY_CONTEXT],
    id: actorId,
    type: "Person",
    preferredUsername: handle,
    name: requiredString(displayName || handle, "display name", 120),
    summary: String(summary).slice(0, 1000),
    ...(iconUrl ? { icon: { type: "Image", url: requireHttpsUrl(iconUrl, "profile photo URL") } } : {}),
    url: actorId,
    inbox: `${actorId}/inbox`,
    outbox: `${actorId}/outbox`,
    followers: `${actorId}/followers`,
    following: `${actorId}/following`,
    endpoints: { sharedInbox: `${base}/inbox` },
    publicKey: { id: `${actorId}#main-key`, owner: actorId, publicKeyPem: key }
  };
}

export function buildNote({ origin, username, postId, content, published, canonicalUrl, followersOnly = false, summary = "" }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  const id = requiredString(postId, "postId", 128);
  const actor = `${base}/@${encodeURIComponent(handle)}`;
  const body = requiredString(content, "content", 20000);
  const date = new Date(published);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Invalid published timestamp");
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/objects/${encodeURIComponent(id)}`,
    type: "Note",
    attributedTo: actor,
    content: body,
    ...(summary ? { summary: String(summary).slice(0, 500) } : {}),
    published: date.toISOString(),
    url: requireHttpsUrl(canonicalUrl, "canonical post URL"),
    to: followersOnly ? [`${actor}/followers`] : [ACTIVITYSTREAMS_PUBLIC],
    cc: followersOnly ? [] : [`${actor}/followers`]
  };
}

export function buildCreate({ origin, username, activityId, note }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  const actor = `${base}/@${encodeURIComponent(handle)}`;
  if (!note || note.type !== "Note" || note.attributedTo !== actor || typeof note.id !== "string") {
    throw new TypeError("Create object must be a Note attributed to its actor");
  }
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Create",
    actor,
    published: note.published,
    to: [...(note.to || [])],
    cc: [...(note.cc || [])],
    object: note
  };
}

export function buildAcceptFollow({ origin, username, activityId, follower }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = `${base}/@${encodeURIComponent(requiredString(username, "username", 64))}`;
  const id = `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`;
  const followerId = requireHttpsUrl(follower, "follower");
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id, type: "Accept", actor, object: {
      "@context": ACTIVITYSTREAMS_CONTEXT,
      id: `${id}#follow`, type: "Follow", actor: followerId, object: actor
    }
  };
}

export function validateInboundActivity(value, { maxContentLength = 20000 } = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Activity must be an object");
  const activity = value;
  if (!["Follow", "Accept", "Reject", "Undo", "Create", "Update", "Delete", "Like", "Announce"].includes(activity.type)) {
    throw new TypeError("Unsupported activity type");
  }
  requireHttpsUrl(activity.id, "activity id");
  const actor = requireHttpsUrl(activity.actor, "activity actor");
  if (activity.type === "Create") {
    const object = activity.object;
    if (!object || object.type !== "Note") throw new TypeError("Create must contain a Note");
    if (requireHttpsUrl(object.attributedTo, "Note attribution") !== actor) throw new TypeError("Actor/object attribution mismatch");
    requireHttpsUrl(object.id, "Note id");
    if (typeof object.content !== "string" || object.content.length > maxContentLength) throw new TypeError("Invalid Note content");
    if (!Array.isArray(object.to) || !Array.isArray(object.cc || [])) throw new TypeError("Invalid Note addressing");
    for (const address of [...object.to, ...(object.cc || [])]) requireHttpsUrl(address, "Note recipient");
  }
  if (activity.type === "Update") {
    const object = activity.object;
    if (!object || typeof object !== "object" || Array.isArray(object)) throw new TypeError("Update must contain an object");
    const objectId = requireHttpsUrl(object.id, "Update object id");
    if (["Person", "Service", "Application", "Organization"].includes(object.type)) {
      if (objectId !== actor) throw new TypeError("Actor Update must update the signing actor");
      if (object.publicKey) {
        const keys = Array.isArray(object.publicKey) ? object.publicKey : [object.publicKey];
        for (const key of keys) {
          if (!key || key.owner !== actor || typeof key.id !== "string" || !key.id.startsWith(actor + "#") ||
              typeof key.publicKeyPem !== "string" || key.publicKeyPem.length > 8192) {
            throw new TypeError("Invalid actor Update public key ownership");
          }
        }
      }
    } else if (object.type === "Note") {
      if (requireHttpsUrl(object.attributedTo, "Note attribution") !== actor) throw new TypeError("Actor/object attribution mismatch");
      if (typeof object.content !== "string" || object.content.length > maxContentLength) throw new TypeError("Invalid Note content");
      if (object.to !== undefined && !Array.isArray(object.to)) throw new TypeError("Invalid Note recipients");
      if (object.cc !== undefined && !Array.isArray(object.cc)) throw new TypeError("Invalid Note recipients");
      for (const address of [...(object.to || []), ...(object.cc || [])]) requireHttpsUrl(address, "Note recipient");
    } else {
      throw new TypeError("Unsupported Update object type");
    }
  }
  if (activity.type === "Follow") requireHttpsUrl(activity.object, "Follow target");
  if (activity.type === "Accept" || activity.type === "Reject") {
    const object = activity.object;
    if (!object || typeof object !== "object" || object.type !== "Follow") throw new TypeError("Invalid Follow response");
    requireHttpsUrl(object.actor, "Follow actor");
    if (requireHttpsUrl(object.object, "Follow target") !== actor) throw new TypeError("Follow response target does not match the signing actor");
  }
  if (activity.type === "Undo" && (!activity.object || typeof activity.object !== "object" ||
      activity.object.actor !== actor || !["Follow", "Like", "Announce"].includes(activity.object.type))) throw new TypeError("Invalid Undo object");
  if (activity.type === "Delete") {
    const objectId = typeof activity.object === "string" ? activity.object : activity.object?.id;
    requireHttpsUrl(objectId, "Delete object");
  }
  if (activity.type === "Like" || activity.type === "Announce") {
    const objectId = typeof activity.object === "string" ? activity.object : activity.object?.id;
    requireHttpsUrl(objectId, "Activity object");
  }
  return activity;
}

export function parseSignatureHeader(header) {
  const raw = requiredString(header, "Signature header", 16384);
  const fields = {};
  for (const part of raw.match(/(?:[^,"]+|"[^"]*")+/g) || []) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    const key = part.slice(0, index).trim().toLowerCase();
    const value = part.slice(index + 1).trim().replace(/^"|"$/g, "");
    fields[key] = value;
  }
  if (!fields.keyid || !fields.signature || !fields.headers || !fields.algorithm) throw new TypeError("Incomplete HTTP Signature");
  if (fields.algorithm.toLowerCase() !== "rsa-sha256") throw new TypeError("Unsupported HTTP Signature algorithm");
  return fields;
}

function pemToBytes(pem) {
  const body = requiredString(pem, "public key").replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g, "");
  let binary;
  try { binary = atob(body); } catch { throw new TypeError("Invalid public key PEM"); }
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

export async function verifyHttpSignature({ request, bodyBytes, publicKeyPem, now = Date.now(), toleranceSeconds = 300 }) {
  const signature = parseSignatureHeader(request.headers.get("Signature") || request.headers.get("Authorization")?.replace(/^Signature\s+/i, "") || "");
  const keyId = requireHttpsUrl(signature.keyid, "keyId");
  const date = request.headers.get("Date");
  if (!date || !Number.isFinite(Date.parse(date)) || Math.abs(now - Date.parse(date)) > toleranceSeconds * 1000) {
    throw new TypeError("Stale or missing HTTP Signature Date");
  }
  const digestHeader = request.headers.get("Digest") || "";
  const signedHeaders = signature.headers.toLowerCase().split(/\s+/);
  const requiresDigest = request.method.toUpperCase() === "POST";
  if (requiresDigest && !digestHeader) throw new TypeError("Missing or invalid Digest header");
  if (digestHeader) {
    const match = /^SHA-256=([A-Za-z0-9+/=]+)$/i.exec(digestHeader);
    if (!match) throw new TypeError("Missing or invalid Digest header");
    const actualDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", bodyBytes));
    const expectedDigest = Uint8Array.from(atob(match[1]), c => c.charCodeAt(0));
    if (actualDigest.length !== expectedDigest.length || actualDigest.some((v, i) => v !== expectedDigest[i])) {
      throw new TypeError("Request body Digest mismatch");
    }
  }
  const url = new URL(request.url);
  if (!signedHeaders.includes("(request-target)") || !signedHeaders.includes("host") || !signedHeaders.includes("date") ||
      (requiresDigest && !signedHeaders.includes("digest")) || (signedHeaders.includes("digest") && !digestHeader)) {
    throw new TypeError("Required HTTP Signature headers are not signed");
  }
  const canonical = signedHeaders.map(name => {
    if (name === "(request-target)") return `(request-target): ${request.method.toLowerCase()} ${url.pathname}${url.search}`;
    if (name === "host") return `host: ${url.host}`;
    const value = request.headers.get(name);
    if (!value) throw new TypeError(`Missing signed header: ${name}`);
    return `${name}: ${value.trim()}`;
  }).join("\n");
  const key = await crypto.subtle.importKey("spki", pemToBytes(publicKeyPem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const sig = Uint8Array.from(atob(signature.signature), c => c.charCodeAt(0));
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, new TextEncoder().encode(canonical));
  return { valid, keyId, actorId: keyId.replace(/#.*$/, "") };
}

export function buildFollow({ origin, username, activityId, targetActor }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = `${base}/@${encodeURIComponent(requiredString(username, "username", 64))}`;
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Follow",
    actor,
    object: requireHttpsUrl(targetActor, "target actor")
  };
}

export function buildUndo({ origin, username, activityId, originalActivity }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = `${base}/@${encodeURIComponent(requiredString(username, "username", 64))}`;
  if (!originalActivity || originalActivity.actor !== actor || !["Follow", "Like", "Announce"].includes(originalActivity.type)) {
    throw new TypeError("Undo must reference an activity owned by the actor");
  }
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Undo",
    actor,
    object: originalActivity
  };
}

export function buildLike({ origin, username, activityId, objectId }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = `${base}/@${encodeURIComponent(requiredString(username, "username", 64))}`;
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Like",
    actor,
    object: requireHttpsUrl(objectId, "object id")
  };
}

export function buildAnnounce({ origin, username, activityId, objectId }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = `${base}/@${encodeURIComponent(requiredString(username, "username", 64))}`;
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Announce",
    actor,
    object: requireHttpsUrl(objectId, "object id"),
    to: [ACTIVITYSTREAMS_PUBLIC]
  };
}

export async function signHttpRequest({ url, method = "POST", bodyBytes = new Uint8Array(), keyId, privateKeyPem, now = Date.now() }) {
  const target = new URL(requireHttpsUrl(url, "delivery URL"));
  const keyIdentifier = requireHttpsUrl(keyId, "keyId");
  const date = new Date(now).toUTCString();
  const includeDigest = String(method).toUpperCase() === "POST";
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bodyBytes));
  const digestValue = btoa(String.fromCharCode(...digest));
  const headers = includeDigest ? "(request-target) host date digest" : "(request-target) host date";
  const canonicalParts = [
    `(request-target): ${String(method).toLowerCase()} ${target.pathname}${target.search}`,
    `host: ${target.host}`,
    `date: ${date}`
  ];
  if (includeDigest) canonicalParts.push(`digest: SHA-256=${digestValue}`);
  const canonical = canonicalParts.join("\n");
  const body = requiredString(privateKeyPem, "private key", 16384)
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  let binary;
  try { binary = atob(body); } catch { throw new TypeError("Invalid private key PEM"); }
  const der = Uint8Array.from(binary, ch => ch.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(canonical)));
  const signatureValue = btoa(String.fromCharCode(...signature));
  return {
    date,
    ...(includeDigest ? { digest: `SHA-256=${digestValue}` } : {}),
    signature: `keyId="${keyIdentifier}",algorithm="rsa-sha256",headers="${headers}",signature="${signatureValue}"`
  };
}
