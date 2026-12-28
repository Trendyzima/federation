/**
 * Optional Instabox federation relay wire contract.
 *
 * The relay receives opaque delivery references only. It must fetch the
 * ActivityPub request from Main over an authenticated, short-lived channel.
 * Actor keys, inbox/outbox state and activity bodies never live in the spool.
 */
export const FEDERATION_RELAY_VERSION = 1;
export const FEDERATION_RELAY_TTL_MS = 15 * 60 * 1000;
export const FEDERATION_RELAY_MAX_ATTEMPTS = 5;
export const FEDERATION_RELAY_BASE_BACKOFF_MS = 5_000;
export const FEDERATION_RELAY_MAX_BACKOFF_MS = 5 * 60 * 1000;
export const FEDERATION_RELAY_MAX_RECORDS = 256;
export const FEDERATION_RELAY_MAX_BYTES = 64 * 1024 * 1024;

function nonEmpty(value, field, max = 256) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new TypeError(`Invalid relay ${field}`);
  return value.trim();
}
function iso(value, field) {
  const parsed = new Date(value);
  if (typeof value !== "string" || !Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) throw new TypeError(`Invalid relay ${field}`);
  return parsed;
}

/** Metadata-only job. No inbox URL, payload, actor key, credential or member data. */
export function buildFederationRelayJob(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Invalid relay job input");
  const allowedInput = ["id","deliveryId","activityId","idempotencyKey","createdAt","expiresAt","attempt"];
  if (Object.keys(input).some(key => !allowedInput.includes(key))) throw new TypeError("Unexpected relay job input field");
  const activityUrl = new URL(nonEmpty(input.activityId, "activityId", 2048));
  if (activityUrl.protocol !== "https:" || !activityUrl.hostname || activityUrl.username || activityUrl.password || activityUrl.hash) {
    throw new TypeError("Relay activity ID must be an absolute HTTPS URL without credentials or fragment");
  }
  const created = input.createdAt ? iso(input.createdAt, "createdAt") : new Date();
  const expires = input.expiresAt ? iso(input.expiresAt, "expiresAt") : new Date(created.getTime() + FEDERATION_RELAY_TTL_MS);
  const job = {
    version: FEDERATION_RELAY_VERSION,
    id: nonEmpty(input.id, "id", 128),
    delivery_id: nonEmpty(input.deliveryId, "deliveryId", 128),
    activity_id: nonEmpty(input.activityId, "activityId", 2048),
    idempotency_key: nonEmpty(input.idempotencyKey, "idempotencyKey", 160),
    created_at: created.toISOString(),
    expires_at: expires.toISOString(),
    attempt: input.attempt ?? 0
  };
  return validateFederationRelayJob(job);
}

export function validateFederationRelayJob(value, now = Date.now()) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid relay job");
  const allowed = ["version","id","delivery_id","activity_id","idempotency_key","created_at","expires_at","attempt"];
  if (Object.keys(value).some(k => !allowed.includes(k)) || allowed.some(k => !(k in value))) throw new TypeError("Unexpected or missing relay job field");
  if (value.version !== FEDERATION_RELAY_VERSION) throw new TypeError("Unsupported relay version");
  const created = iso(value.created_at, "created_at");
  const expires = iso(value.expires_at, "expires_at");
  if (expires <= created || expires.getTime() - created.getTime() > FEDERATION_RELAY_TTL_MS) throw new TypeError("Relay TTL exceeds limit");
  if (created.getTime() > now + 60_000) throw new TypeError("Relay job created in the future");
  if (!Number.isInteger(value.attempt) || value.attempt < 0 || value.attempt >= FEDERATION_RELAY_MAX_ATTEMPTS) throw new TypeError("Invalid relay attempt");
  nonEmpty(value.id, "id", 128); nonEmpty(value.delivery_id, "delivery_id", 128);
  const activityUrl = new URL(nonEmpty(value.activity_id, "activity_id", 2048));
  if (activityUrl.protocol !== "https:" || !activityUrl.hostname || activityUrl.username || activityUrl.password || activityUrl.hash) {
    throw new TypeError("Relay activity ID must be an absolute HTTPS URL without credentials or fragment");
  }
  nonEmpty(value.idempotency_key, "idempotency_key", 160);
  return { ...value };
}

export function isFederationRelayJobExpired(job, now = Date.now()) {
  const valid = validateFederationRelayJob(job, now);
  return new Date(valid.expires_at).getTime() <= now;
}

/** Atomic unique-key claim is required; duplicate IDs must never execute twice. */
export async function claimFederationRelayJob({ store, job, now = Date.now() }) {
  const valid = validateFederationRelayJob(job, now);
  if (isFederationRelayJobExpired(valid, now)) return { accepted: false, reason: "expired" };
  const result = await store.claimJob(valid.idempotency_key, valid.id, valid.expires_at);
  return result === true ? { accepted: true, duplicate: false } : { accepted: false, reason: "duplicate" };
}

export function buildFederationRelayAck(input) {
  const ack = {
    version: FEDERATION_RELAY_VERSION,
    job_id: nonEmpty(input.jobId, "ack jobId", 128),
    delivery_id: nonEmpty(input.deliveryId, "ack deliveryId", 128),
    idempotency_key: nonEmpty(input.idempotencyKey, "ack idempotencyKey", 160),
    outcome: input.outcome,
    attempt: input.attempt,
    acknowledged_at: (input.acknowledgedAt ? iso(input.acknowledgedAt, "acknowledgedAt") : new Date()).toISOString(),
    ...(input.httpStatus === undefined ? {} : { http_status: input.httpStatus })
  };
  return validateFederationRelayAck(ack);
}
export function validateFederationRelayAck(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("Invalid relay acknowledgment");
  const allowed = ["version","job_id","delivery_id","idempotency_key","outcome","attempt","acknowledged_at","http_status"];
  if (Object.keys(value).some(k => !allowed.includes(k))) throw new TypeError("Unexpected relay acknowledgment field");
  if (value.version !== FEDERATION_RELAY_VERSION || !["delivered","retry","dead","expired"].includes(value.outcome)) throw new TypeError("Invalid relay acknowledgment outcome");
  nonEmpty(value.job_id, "ack job_id", 128); nonEmpty(value.delivery_id, "ack delivery_id", 128);
  nonEmpty(value.idempotency_key, "ack idempotency_key", 160); iso(value.acknowledged_at, "acknowledged_at");
  if (!Number.isInteger(value.attempt) || value.attempt < 0 || value.attempt >= FEDERATION_RELAY_MAX_ATTEMPTS) throw new TypeError("Invalid acknowledgment attempt");
  if (value.http_status !== undefined && (!Number.isInteger(value.http_status) || value.http_status < 100 || value.http_status > 599)) throw new TypeError("Invalid acknowledgment HTTP status");
  if (value.outcome === "delivered" && (!Number.isInteger(value.http_status) || value.http_status < 200 || value.http_status >= 300)) {
    throw new TypeError("Delivered acknowledgment requires a successful remote inbox HTTP status");
  }
  return { ...value };
}

export function federationRelayRetryDecision({ attempt, httpStatus, timedOut = false, now = Date.now(), jitter = 0 }) {
  if (!Number.isInteger(attempt) || attempt < 0) throw new TypeError("Invalid relay attempt");
  const transient = timedOut || httpStatus === 408 || httpStatus === 425 || httpStatus === 429 || (Number.isInteger(httpStatus) && httpStatus >= 500 && httpStatus <= 599);
  const nextAttempt = attempt + 1;
  if (!transient) return { retry: false, outcome: "dead", nextAttempt: null, retryAt: null };
  if (nextAttempt >= FEDERATION_RELAY_MAX_ATTEMPTS) return { retry: false, outcome: "dead", nextAttempt: null, retryAt: null };
  const base = Math.min(FEDERATION_RELAY_MAX_BACKOFF_MS, FEDERATION_RELAY_BASE_BACKOFF_MS * (2 ** attempt));
  const boundedJitter = Math.max(0, Math.min(1, Number(jitter) || 0));
  return { retry: true, outcome: "retry", nextAttempt, retryAt: new Date(now + Math.min(FEDERATION_RELAY_MAX_BACKOFF_MS, Math.round(base * (0.8 + boundedJitter * 0.4)))) };
}


/**
 * Select the optional transport without ever making relay availability a
 * federation dependency. The caller must hold the authoritative Main outbox
 * lease before invoking this function.
 *
 * Ambiguous transport failures are NOT treated as rejection: the relay may
 * have accepted the job before the response was lost. Leave the durable Main
 * row leased/reconcilable instead of racing a direct POST against it.
 */
export async function dispatchOptionalFederationRelay({ job, relay, direct }) {
  job = validateFederationRelayJob(job);
  if (typeof direct !== "function") throw new TypeError("Direct ActivityPub dispatcher is required");
  let available = false;
  if (relay && typeof relay.isAvailable === "function") {
    // A failed health probe occurs before an offer is sent, so no remote claim
    // can exist. Treat it exactly like a sleeping/unavailable relay and keep
    // the authoritative direct dispatcher available.
    try { available = await relay.isAvailable(); } catch { available = false; }
  }
  if (!available) {
    const result = await direct(job);
    return { path: "direct", outcome: "completed", result };
  }
  if (typeof relay.offer !== "function") throw new TypeError("Relay offer function is required");
  try {
    const receipt = await relay.offer(job);
    if (receipt && receipt.accepted === true && receipt.jobId === job.id) {
      return { path: "relay", outcome: "accepted_pending_ack", receipt };
    }
    if (receipt && receipt.accepted === false && receipt.definitive === true) {
      const result = await direct(job);
      return { path: "direct", outcome: "completed_after_relay_rejection", result };
    }
    return { path: "relay", outcome: "acceptance_unknown" };
  } catch {
    // A timeout/reset can occur after the receiver committed its unique claim.
    // Never issue a second remote delivery based on an ambiguous response.
    return { path: "relay", outcome: "acceptance_unknown" };
  }
}

/**
 * Deterministic spool cleanup plan: expired first, then oldest-first FIFO until
 * both record and byte ceilings are satisfied. Caller must unlink only these
 * disposable relay files; never touch Main/D1 or Blogger data.
 */
export function planFederationRelayCleanup(entries, { now = Date.now(), maxRecords = FEDERATION_RELAY_MAX_RECORDS, maxBytes = FEDERATION_RELAY_MAX_BYTES } = {}) {
  if (!Array.isArray(entries) || !Number.isInteger(maxRecords) || maxRecords < 0 || !Number.isFinite(maxBytes) || maxBytes < 0) throw new TypeError("Invalid relay cleanup input");
  const normalized = entries.map(entry => {
    if (!entry || typeof entry.id !== "string" || !Number.isFinite(entry.bytes) || entry.bytes < 0) throw new TypeError("Invalid relay spool entry");
    return { ...entry, created: iso(entry.createdAt, "spool createdAt").getTime(), expires: iso(entry.expiresAt, "spool expiresAt").getTime() };
  });
  const remove = new Set(normalized.filter(e => e.expires <= now).map(e => e.id));
  const kept = normalized.filter(e => !remove.has(e.id)).sort((a,b) => a.created - b.created || a.id.localeCompare(b.id));
  let bytes = kept.reduce((sum,e) => sum + e.bytes, 0);
  let count = kept.length;
  for (const entry of kept) {
    if (count <= maxRecords && bytes <= maxBytes) break;
    remove.add(entry.id); count--; bytes -= entry.bytes;
  }
  return { removeIds: normalized.filter(e => remove.has(e.id)).map(e => e.id), remainingRecords: count, remainingBytes: bytes };
}

/** Durable ack precedes spool deletion. A failed persistence leaves the job intact. */
export async function persistFederationRelayAckAndDelete({ store, job, ack }) {
  const validJob = validateFederationRelayJob(job);
  const validAck = validateFederationRelayAck(ack);
  if (validAck.job_id !== validJob.id || validAck.delivery_id !== validJob.delivery_id || validAck.idempotency_key !== validJob.idempotency_key) {
    throw new TypeError("Relay acknowledgment does not match job");
  }
  await store.persistAcknowledgment(validAck); // must be durable and unique-keyed
  await store.deleteJob(validJob.id);
  return { acknowledged: true, deleted: true };
}
