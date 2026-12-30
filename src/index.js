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

function resolveActorId(base, username, actorUrl) {
  const handle = requiredString(username, "username", 64);
  if (actorUrl === undefined || actorUrl === null || actorUrl === "") return base + "/@" + encodeURIComponent(handle);
  const resolved = requireHttpsUrl(actorUrl, "actor URL");
  const parsed = new URL(resolved);
  if (parsed.origin !== base || parsed.search || parsed.hash) {
    throw new TypeError("Actor URL must be a canonical HTTPS URL on the configured origin");
  }
  return resolved;
}

export function buildActor({ origin, username, actorUrl, displayName, summary = "", publicKeyPem, iconUrl }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{1,63}$/.test(handle)) throw new TypeError("Invalid username");
  const actorId = resolveActorId(base, handle, actorUrl);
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

export function normalizeMastodonMediaAttachment(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid Mastodon media attachment");
  const item = value;
  const kind = String(item.type || "").toLowerCase();
  const mediaType = requiredString(String(item.mime_type || item.mimeType || ""), "Mastodon media type", 120).split(";", 1)[0].trim().toLowerCase();
  const candidate = typeof item.remote_url === "string" && item.remote_url ? item.remote_url : item.url;
  const url = requireHttpsUrl(candidate, "Mastodon media URL");
  const allowed = kind === "image" ? mediaType.startsWith("image/") :
    kind === "video" || kind === "gifv" ? mediaType.startsWith("video/") :
    kind === "audio" ? mediaType.startsWith("audio/") : false;
  if (!allowed) throw new TypeError("Mastodon attachment type does not match its MIME type");
  const name = typeof item.description === "string" ? item.description.trim().slice(0, 300) :
    typeof item.name === "string" ? item.name.trim().slice(0, 300) : "";
  return { type: kind === "image" ? "Image" : "Document", mediaType, url, ...(name ? { name } : {}) };
}
export function normalizeMastodonMediaAttachments(value) {
  if (!Array.isArray(value) || value.length > 20) throw new TypeError("Invalid Mastodon media attachment list");
  return value.map(normalizeMastodonMediaAttachment);
}

export function normalizeHashtags(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 30) throw new TypeError("Invalid hashtag list");
  const seen = new Set();
  const result = [];
  for (const raw of value) {
    if (typeof raw !== "string") throw new TypeError("Invalid hashtag");
    const name = raw.trim().replace(/^#+/, "").normalize("NFKC");
    if (!/^[\p{L}\p{N}_]{2,64}$/u.test(name)) throw new TypeError("Invalid hashtag");
    const key = name.toLocaleLowerCase();
    if (!seen.has(key)) { seen.add(key); result.push(name); }
  }
  return result;
}

export function buildNote({ origin, username, actorUrl, postId, content, published, canonicalUrl, followersOnly = false, summary = "", attachments = [], hashtags = [] }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  const id = requiredString(postId, "postId", 128);
  const actor = resolveActorId(base, handle, actorUrl);
  const body = requiredString(content, "content", 20000);
  if (followersOnly) throw new TypeError("Only explicitly public content can be federated");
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
    attachment: normalizeMastodonMediaAttachments(attachments),
    ...(normalizeHashtags(hashtags).length ? { tag: normalizeHashtags(hashtags).map(name => ({ type: "Hashtag", href: `${base}/tags/${encodeURIComponent(name)}`, name: `#${name}` })) } : {}),
    to: followersOnly ? [`${actor}/followers`] : [ACTIVITYSTREAMS_PUBLIC],
    cc: followersOnly ? [] : [`${actor}/followers`]
  };
}

/**
 * Represent an externally hosted video without claiming or copying its media bytes.
 * The canonical YouTube URL remains the playback target and source attribution.
 */
export function buildExternalVideo({ origin, username, actorUrl, postId, title, summary = "", published, canonicalUrl, provider = "youtube" }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  const id = requiredString(postId, "postId", 128);
  const actor = resolveActorId(base, handle, actorUrl);
  const date = new Date(published);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Invalid published timestamp");
  const source = requireHttpsUrl(canonicalUrl, "external video URL");
  const parsed = new URL(source);
  if (provider !== "youtube" || parsed.hostname !== "www.youtube.com" || parsed.pathname !== "/watch" || !/^[A-Za-z0-9_-]{11}$/.test(parsed.searchParams.get("v") || "")) {
    throw new TypeError("Unsupported external video source");
  }
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/objects/${encodeURIComponent(id)}`,
    type: "Video",
    attributedTo: actor,
    name: requiredString(title, "video title", 200),
    ...(summary ? { summary: String(summary).slice(0, 1000) } : {}),
    published: date.toISOString(),
    url: { type: "Link", href: source, mediaType: "text/html" },
    to: [ACTIVITYSTREAMS_PUBLIC],
    cc: [`${actor}/followers`]
  };
}

export function buildCreate({ origin, username, actorUrl, activityId, note }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const handle = requiredString(username, "username", 64);
  const actor = resolveActorId(base, handle, actorUrl);
  if (!note || note.type !== "Note" || note.attributedTo !== actor || typeof note.id !== "string") {
    throw new TypeError("Create object must be a Note attributed to its actor");
  }
  const recipients = [...(Array.isArray(note.to) ? note.to : []), ...(Array.isArray(note.cc) ? note.cc : [])];
  if (!recipients.includes(ACTIVITYSTREAMS_PUBLIC)) {
    throw new TypeError("Create must contain an explicitly public Note");
  }
  const activity = {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Create",
    actor,
    published: note.published,
    to: [...(note.to || [])],
    cc: [...(note.cc || [])],
    object: note
  };
  validateInboundActivity(activity);
  return activity;
}

export function buildUpdate({ origin, username, actorUrl, activityId, object }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = resolveActorId(base, username, actorUrl);
  if (!object || typeof object !== "object" || Array.isArray(object)) {
    throw new TypeError("Update must contain an actor-owned object");
  }
  let to, cc;
  if (["Person", "Service", "Application", "Organization"].includes(object.type)) {
    if (requireHttpsUrl(object.id, "Update actor id") !== actor) {
      throw new TypeError("Actor Update must update the signing actor");
    }
    to = [ACTIVITYSTREAMS_PUBLIC];
    cc = [`${actor}/followers`];
  } else if (object.type === "Note") {
    if (requireHttpsUrl(object.attributedTo, "Note attribution") !== actor) {
      throw new TypeError("Note Update must be attributed to the signing actor");
    }
    to = Array.isArray(object.to) ? [...object.to] : [];
    cc = Array.isArray(object.cc) ? [...object.cc] : [];
    if (![...to, ...cc].includes(ACTIVITYSTREAMS_PUBLIC)) {
      throw new TypeError("Only explicitly public Notes can be updated through federation");
    }
  } else {
    throw new TypeError("Unsupported Update object type");
  }
  const activity = {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Update",
    actor,
    to,
    cc,
    object
  };
  validateInboundActivity(activity);
  return activity;
}

export function buildAcceptFollow({ origin, username, actorUrl, activityId, follower }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = resolveActorId(base, username, actorUrl);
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

function validateActivityPubTags(value) {
  if (value === undefined || value === null) return;
  if (!Array.isArray(value) || value.length > 30) throw new TypeError("Invalid ActivityPub hashtag list");
  const seen = new Set();
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item) || item.type !== "Hashtag" || typeof item.name !== "string" || !/^#[\p{L}\p{N}_]{2,64}$/u.test(item.name)) throw new TypeError("Invalid ActivityPub hashtag");
    requireHttpsUrl(item.href, "hashtag URL");
    const key = item.name.normalize("NFKC").toLocaleLowerCase();
    if (seen.has(key)) throw new TypeError("Duplicate ActivityPub hashtag");
    seen.add(key);
  }
}

function validateActivityPubAttachments(value) {
  if (value === undefined || value === null) return;
  const attachments=Array.isArray(value)?value:[value];
  if (attachments.length > 20) throw new TypeError("Invalid ActivityPub attachment list");
  for (const item of attachments) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        !["Image","Video","Audio","Document"].includes(String(item.type))) throw new TypeError("Invalid ActivityPub attachment");
    const mediaType=requiredString(String(item.mediaType||""),"attachment media type",120).split(";",1)[0].trim().toLowerCase();
    if ((item.type==="Image"&&!mediaType.startsWith("image/")) ||
        (item.type==="Video"&&!mediaType.startsWith("video/")) ||
        (item.type==="Audio"&&!mediaType.startsWith("audio/"))) throw new TypeError("ActivityPub attachment type does not match its media type");
    const raw=Array.isArray(item.url)?item.url[0]:item.url;
    const target=typeof raw==="string"?raw:raw&&typeof raw==="object"&&!Array.isArray(raw)?raw.href:"";
    requireHttpsUrl(target,"attachment URL");
    if (item.name!==undefined&&typeof item.name!=="string") throw new TypeError("Invalid attachment name");
    if (typeof item.name==="string"&&item.name.length>300) throw new TypeError("Attachment name is too long");
  }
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
    validateActivityPubAttachments(object.attachment);
    validateActivityPubTags(object.tag);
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
      validateActivityPubAttachments(object.attachment);
      validateActivityPubTags(object.tag);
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

export function parseMessageSignatureInput(header) {
  const raw=requiredString(header,"Signature-Input",16384).trim();
  const match=/^sig1=(\([^)]*\)(?:;[^,]+)?)$/.exec(raw);
  if(!match)throw new TypeError("Unsupported HTTP Message Signature input");
  const signatureParams=match[1];
  const componentList=signatureParams.slice(0,signatureParams.indexOf(")")+1);
  const components=Array.from(componentList.matchAll(/\"([^\"]+)\"/g),m=>m[1]);
  const createdMatch=/;created=(\d+)/.exec(signatureParams);
  const keyMatch=/;keyid=\"([^\"]+)\"/.exec(signatureParams);
  const algorithmMatch=/;alg=\"([^\"]+)\"/.exec(signatureParams);
  if(!components.length||!createdMatch||!keyMatch)throw new TypeError("Incomplete HTTP Message Signature input");
  if(new Set(components).size!==components.length)throw new TypeError("Duplicate HTTP Message Signature component");
  const created=Number(createdMatch[1]);
  if(!Number.isSafeInteger(created)||created<=0)throw new TypeError("Invalid HTTP Message Signature created time");
  const algorithm=algorithmMatch?.[1]||"rsa-v1_5-sha256";
  if(!["rsa-v1_5-sha256","ed25519"].includes(algorithm))throw new TypeError("Unsupported HTTP Message Signature algorithm");
  return {components,created,keyid:keyMatch[1],algorithm,signatureParams};
}
export function getSignatureKeyId(request) {
  const input=request.headers.get("Signature-Input");
  if(input)return parseMessageSignatureInput(input).keyid;
  const header=request.headers.get("Signature")||request.headers.get("Authorization")?.replace(/^Signature\s+/i,"")||"";
  return parseSignatureHeader(header).keyid;
}

function pemToBytes(pem) {
  const body = requiredString(pem, "public key").replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g, "");
  let binary;
  try { binary = atob(body); } catch { throw new TypeError("Invalid public key PEM"); }
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function verifyMessageSignature({request,bodyBytes,publicKeyPem,now,toleranceSeconds}) {
  const input=parseMessageSignatureInput(request.headers.get("Signature-Input")||"");
  const keyId=requireHttpsUrl(input.keyid,"keyId");
  if(Math.abs(Math.floor(now/1000)-input.created)>toleranceSeconds)throw new TypeError("Stale or missing HTTP Message Signature created time");
  const signatureHeader=request.headers.get("Signature")||"";
  const signatureMatch=/^sig1=:([A-Za-z0-9+/=]+):$/.exec(signatureHeader.trim());
  if(!signatureMatch)throw new TypeError("Missing or invalid HTTP Message Signature");
  const method=request.method.toUpperCase();
  const hasDigestComponent=input.components.includes("content-digest");
  const requiresDigest=method==="POST"||hasDigestComponent;
  if(!input.components.includes("@method")||!input.components.includes("@target-uri")||
      (method==="POST"&&!hasDigestComponent)||input.components.some(x=>!new Set(["@method","@target-uri","@authority","@scheme","@path","@query","host","date","content-digest"]).has(x))) {
    throw new TypeError("Required HTTP Message Signature components are missing or unsupported");
  }
  const digestHeader=request.headers.get("Content-Digest")||"";
  if(requiresDigest) {
    const digestMatch=/(?:^|,\s*)sha-256=:([A-Za-z0-9+/=]+):/i.exec(digestHeader);
    if(!digestMatch)throw new TypeError("Missing or invalid Content-Digest");
    const actualDigest=new Uint8Array(await crypto.subtle.digest("SHA-256",bodyBytes));
    let expectedDigest;
    try { expectedDigest=Uint8Array.from(atob(digestMatch[1]),c=>c.charCodeAt(0)); } catch { throw new TypeError("Invalid Content-Digest encoding"); }
    if(actualDigest.length!==expectedDigest.length||actualDigest.some((v,i)=>v!==expectedDigest[i]))throw new TypeError("Request body Content-Digest mismatch");
  }
  const url=new URL(request.url);
  const valueFor=(component)=>{
    if(component==="@method")return method;
    if(component==="@target-uri")return url.href;
    if(component==="@authority")return url.host;
    if(component==="@scheme")return url.protocol.slice(0,-1);
    if(component==="@path")return url.pathname;
    if(component==="@query")return url.search;
    const value=request.headers.get(component);
    if(!value)throw new TypeError(`Missing signed HTTP Message Signature component: ${component}`);
    return value.trim();
  };
  const canonical=input.components.map(name=>`"${name}": ${valueFor(name)}`).join("\n")+ `\n"@signature-params": ${input.signatureParams}`;
  const algorithm=input.algorithm==="ed25519"?{name:"Ed25519"}:{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"};
  const key=await crypto.subtle.importKey("spki",pemToBytes(publicKeyPem),algorithm,false,["verify"]);
  const signature=Uint8Array.from(atob(signatureMatch[1]),c=>c.charCodeAt(0));
  const valid=await crypto.subtle.verify(input.algorithm==="ed25519"?"Ed25519":"RSASSA-PKCS1-v1_5",key,signature,new TextEncoder().encode(canonical));
  return {valid,keyId,actorId:keyId.replace(/#.*$/,"")};
}
export async function verifyHttpSignature({ request, bodyBytes, publicKeyPem, now = Date.now(), toleranceSeconds = 300 }) {
  if(request.headers.get("Signature-Input"))return verifyMessageSignature({request,bodyBytes,publicKeyPem,now,toleranceSeconds});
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

export function buildFollow({ origin, username, actorUrl, activityId, targetActor }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = resolveActorId(base, username, actorUrl);
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Follow",
    actor,
    object: requireHttpsUrl(targetActor, "target actor")
  };
}

export function buildUndo({ origin, username, actorUrl, activityId, originalActivity }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = resolveActorId(base, username, actorUrl);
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

export function buildLike({ origin, username, actorUrl, activityId, objectId }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = resolveActorId(base, username, actorUrl);
  return {
    "@context": ACTIVITYSTREAMS_CONTEXT,
    id: `${base}/ap/activities/${encodeURIComponent(requiredString(activityId, "activityId", 128))}`,
    type: "Like",
    actor,
    object: requireHttpsUrl(objectId, "object id")
  };
}

export function buildAnnounce({ origin, username, actorUrl, activityId, objectId }) {
  const base = new URL(requireHttpsUrl(origin, "origin")).origin;
  const actor = resolveActorId(base, username, actorUrl);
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


export async function signHttpMessageRequest({url,method="POST",bodyBytes=new Uint8Array(),keyId,privateKeyPem,now=Date.now(),algorithm="rsa-v1_5-sha256"}) {
  const target=new URL(requireHttpsUrl(url,"delivery URL"));
  const keyIdentifier=requireHttpsUrl(keyId,"keyId");
  if(!["rsa-v1_5-sha256","ed25519"].includes(algorithm))throw new TypeError("Unsupported HTTP Message Signature algorithm");
  const created=Math.floor(now/1000);
  const includeDigest=String(method).toUpperCase()==="POST";
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bodyBytes));
  const digestValue=btoa(String.fromCharCode(...digest));
  const contentDigest=`sha-256=:${digestValue}:`;
  const components=includeDigest?["@method","@target-uri","content-digest"]:["@method","@target-uri"];
  const signatureParams=`(${components.map(x=>`"${x}"`).join(" ")});created=${created};keyid="${keyIdentifier}";alg="${algorithm}"`;
  const canonical=components.map(name=>{
    if(name==="@method")return `"@method": ${String(method).toUpperCase()}`;
    if(name==="@target-uri")return `"@target-uri": ${target.href}`;
    return `"content-digest": ${contentDigest}`;
  }).join("\n")+ `\n"@signature-params": ${signatureParams}`;
  const body=requiredString(privateKeyPem,"private key",16384).replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  let binary;try{binary=atob(body)}catch{throw new TypeError("Invalid private key PEM")}
  const der=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
  const keyAlgorithm=algorithm==="ed25519"?{name:"Ed25519"}:{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"};
  const key=await crypto.subtle.importKey("pkcs8",der,keyAlgorithm,false,["sign"]);
  const signature=new Uint8Array(await crypto.subtle.sign(algorithm==="ed25519"?"Ed25519":"RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(canonical)));
  const signatureValue=btoa(String.fromCharCode(...signature));
  return {...(includeDigest?{contentDigest}:{}),signatureInput:`sig1=${signatureParams}`,signature:`sig1=:${signatureValue}:`};
}
export { normalizeAtprotoDid, normalizeAtprotoHandle, parseAtprotoUri, normalizeAtprotoLabel, normalizeAtprotoFeedGenerator, normalizeAtprotoModerationPreferences } from "./atproto.js";

// Blueski's internal webhook envelope is deliberately separate from ActivityPub.
// Remote Fediverse servers still receive standard ActivityPub JSON over signed HTTP.
const FEDERATION_WEBHOOK_TYPES = new Set([
  "federation.activity.accepted",
  "federation.delivery.delivered",
  "federation.delivery.retrying",
  "federation.delivery.dead",
  "federation.actor.updated",
  "federation.relationship.changed",
  "federation.object.published",
  "federation.object.deleted"
]);
const FEDERATION_WEBHOOK_DATA_KEYS = new Set([
  "activity_id", "actor_id", "object_id", "delivery_id", "recipient_count",
  "status", "reason_code", "trace_id", "remote_domain_hash"
]);
const FEDERATION_WEBHOOK_MAX_BYTES = 16 * 1024;
const FEDERATION_WEBHOOK_CLOCK_SKEW_SECONDS = 300;

function webhookBytes(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  throw new TypeError("Webhook body must be raw bytes");
}
function webhookHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}
function webhookUnhex(value) {
  if (typeof value !== "string" || !/^(?:[a-f0-9]{2}){32}$/i.test(value)) throw new TypeError("Invalid webhook signature");
  return Uint8Array.from(value.match(/../g), pair => parseInt(pair, 16));
}
function webhookMessage(timestamp, eventId, bodyBytes) {
  const prefix = new TextEncoder().encode(String(timestamp) + "." + eventId + ".");
  const message = new Uint8Array(prefix.length + bodyBytes.length);
  message.set(prefix, 0);
  message.set(bodyBytes, prefix.length);
  return message;
}
function validateFederationWebhookData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new TypeError("Invalid federation webhook data");
  const entries = Object.entries(data);
  if (!entries.length || entries.length > 9) throw new TypeError("Invalid federation webhook data fields");
  for (const [key, value] of entries) {
    if (!FEDERATION_WEBHOOK_DATA_KEYS.has(key)) throw new TypeError("Unsupported federation webhook data field");
    if (key === "recipient_count") {
      if (!Number.isInteger(value) || value < 0 || value > 1000000) throw new TypeError("Invalid federation webhook recipient count");
    } else if (typeof value === "string") {
      if (!value.length || value.length > 2048 || /(?:bearer\\s|token=|password=|-----BEGIN)/i.test(value)) throw new TypeError("Unsafe federation webhook data value");
      if (["activity_id", "actor_id", "object_id"].includes(key)) requireHttpsUrl(value, "federation webhook reference");
      if (key === "remote_domain_hash" && !/^[a-f0-9]{64}$/.test(value)) throw new TypeError("Invalid federation webhook domain hash");
      if (key === "status" && !["accepted", "pending", "delivered", "retrying", "dead", "rejected"].includes(value)) throw new TypeError("Invalid federation webhook status");
      if (key === "reason_code" && !/^[a-z0-9._-]{1,128}$/.test(value)) throw new TypeError("Invalid federation webhook reason code");
      if (key === "trace_id" && !/^[a-zA-Z0-9._:-]{1,128}$/.test(value)) throw new TypeError("Invalid federation webhook trace ID");
    } else {
      throw new TypeError("Invalid federation webhook data value");
    }
  }
  return data;
}
export function validateFederationWebhookEnvelope(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid federation webhook envelope");
  const keys = Object.keys(value).sort().join(",");
  if (keys !== "created_at,data,id,producer,type,version") throw new TypeError("Unexpected federation webhook envelope fields");
  if (value.version !== 1) throw new TypeError("Unsupported federation webhook version");
  if (typeof value.id !== "string" || !/^evt_[a-f0-9]{32}$/.test(value.id)) throw new TypeError("Invalid federation webhook event ID");
  if (typeof value.producer !== "string" || !/^[a-z0-9][a-z0-9._-]{1,63}$/.test(value.producer)) throw new TypeError("Invalid federation webhook producer");
  if (!FEDERATION_WEBHOOK_TYPES.has(value.type)) throw new TypeError("Unsupported federation webhook event type");
  if (typeof value.created_at !== "string" || !Number.isFinite(Date.parse(value.created_at)) || new Date(value.created_at).toISOString() !== value.created_at) {
    throw new TypeError("Invalid federation webhook creation timestamp");
  }
  validateFederationWebhookData(value.data);
  return value;
}
export function buildFederationWebhookEnvelope({ id, producer, type, createdAt = new Date().toISOString(), data }) {
  const envelope = { version: 1, id, producer, type, created_at: createdAt, data };
  return validateFederationWebhookEnvelope(envelope);
}
export async function deriveFederationWebhookSecret({ rootSecret, consumerId }) {
  if (typeof rootSecret !== "string" || rootSecret.length < 32 || rootSecret.length > 4096) throw new TypeError("Invalid webhook root secret");
  if (typeof consumerId !== "string" || !/^[a-z0-9][a-z0-9._-]{1,63}$/.test(consumerId)) throw new TypeError("Invalid webhook consumer ID");
  const rootKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(rootSecret), "HKDF", false, ["deriveBits"]);
  const salt = new TextEncoder().encode("blueski:federation:webhooks:v1");
  const info = new TextEncoder().encode("consumer:" + consumerId);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, rootKey, 256));
  return webhookHex(bits);
}
export async function signFederationWebhook({ bodyBytes, secret, eventId, timestamp = Math.floor(Date.now() / 1000) }) {
  const body = webhookBytes(bodyBytes);
  if (body.byteLength > FEDERATION_WEBHOOK_MAX_BYTES) throw new TypeError("Federation webhook body is too large");
  if (typeof secret !== "string" || !/^(?:[a-f0-9]{2}){32}$/i.test(secret)) throw new TypeError("Invalid federation webhook signing secret");
  if (typeof eventId !== "string" || !/^evt_[a-f0-9]{32}$/.test(eventId)) throw new TypeError("Invalid federation webhook event ID");
  if (!Number.isSafeInteger(timestamp) || timestamp < 1) throw new TypeError("Invalid federation webhook timestamp");
  const key = await crypto.subtle.importKey("raw", webhookUnhex(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, webhookMessage(timestamp, eventId, body)));
  return { timestamp: String(timestamp), eventId, signature: "v1=" + webhookHex(signature) };
}
export async function verifyFederationWebhook({ bodyBytes, secret, eventId, timestamp, signature, now = Date.now(), toleranceSeconds = FEDERATION_WEBHOOK_CLOCK_SKEW_SECONDS }) {
  try {
    const body = webhookBytes(bodyBytes);
    if (body.byteLength > FEDERATION_WEBHOOK_MAX_BYTES || typeof secret !== "string" || !/^(?:[a-f0-9]{2}){32}$/i.test(secret)) return { valid: false, reason: "invalid_input" };
    if (!Number.isSafeInteger(toleranceSeconds) || toleranceSeconds < 0 || toleranceSeconds > FEDERATION_WEBHOOK_CLOCK_SKEW_SECONDS) return { valid: false, reason: "invalid_input" };
    if (typeof eventId !== "string" || !/^evt_[a-f0-9]{32}$/.test(eventId) || !/^[1-9][0-9]{0,11}$/.test(String(timestamp))) return { valid: false, reason: "invalid_headers" };
    const seconds = Number(timestamp), current = Math.floor(now / 1000);
    if (!Number.isSafeInteger(seconds) || !Number.isSafeInteger(current) || Math.abs(current - seconds) > toleranceSeconds) return { valid: false, reason: "stale_timestamp" };
    if (typeof signature !== "string" || !signature.startsWith("v1=")) return { valid: false, reason: "invalid_signature" };
    let supplied;
    try { supplied = webhookUnhex(signature.slice(3)); } catch { return { valid: false, reason: "invalid_signature" }; }
    const key = await crypto.subtle.importKey("raw", webhookUnhex(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, supplied, webhookMessage(seconds, eventId, body));
    return { valid, reason: valid ? "ok" : "signature_mismatch" };
  } catch {
    return { valid: false, reason: "invalid_input" };
  }
}

export async function verifyFederationWebhookRequest({ bodyBytes, secret, headers, now = Date.now(), toleranceSeconds = FEDERATION_WEBHOOK_CLOCK_SKEW_SECONDS }) {
  try {
    const body = webhookBytes(bodyBytes);
    if (body.byteLength > FEDERATION_WEBHOOK_MAX_BYTES) return { valid: false, reason: "body_too_large" };
    if (!headers || typeof headers.get !== "function") return { valid: false, reason: "invalid_headers" };
    const eventId = headers.get("X-Blueski-Event-Id") || "";
    const timestamp = headers.get("X-Blueski-Webhook-Timestamp") || "";
    const signature = headers.get("X-Blueski-Webhook-Signature") || "";
    let envelope;
    try {
      envelope = validateFederationWebhookEnvelope(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)));
    } catch {
      return { valid: false, reason: "invalid_envelope" };
    }
    if (envelope.id !== eventId) return { valid: false, reason: "event_id_mismatch" };
    const result = await verifyFederationWebhook({ bodyBytes: body, secret, eventId, timestamp, signature, now, toleranceSeconds });
    return result.valid ? { ...result, envelope } : result;
  } catch {
    return { valid: false, reason: "invalid_input" };
  }
}

export * from "./relay.js";

export { normalizeMastodonPublicTimeline } from "./instance-feed.js";
