export const ACTIVITYSTREAMS_PUBLIC: string;
export const ACTIVITYPUB_CONTENT_TYPE: string;

export function requireHttpsUrl(value: string, field?: string): string;
export function buildActor(input: {
  origin: string; username: string; actorUrl?: string; displayName?: string; summary?: string; publicKeyPem: string; iconUrl?: string;
}): Record<string, unknown>;
export function buildNote(input: {
  origin: string; username: string; actorUrl?: string; postId: string; content: string; published: string | Date;
  canonicalUrl: string; followersOnly?: boolean; summary?: string; attachments?: unknown[]; hashtags?: string[];
}): Record<string, unknown>;
export function buildExternalVideo(input: {
  origin: string; username: string; actorUrl?: string; postId: string; title: string; summary?: string;
  published: string | Date; canonicalUrl: string; provider?: "youtube";
}): Record<string, unknown>;
export function buildCreate(input: {
  origin: string; username: string; actorUrl?: string; activityId: string; note: Record<string, any>;
}): Record<string, unknown>;
export function buildUpdate(input: {
  origin: string; username: string; actorUrl?: string; activityId: string; object: Record<string, any>;
}): Record<string, unknown>;
export function buildAcceptFollow(input: {
  origin: string; username: string; actorUrl?: string; activityId: string; follower: string;
}): Record<string, unknown>;
export function validateInboundActivity(value: unknown, options?: { maxContentLength?: number }): Record<string, any>;
export function parseSignatureHeader(header: string): Record<string, string>;
export function parseMessageSignatureInput(header: string): { components:string[]; created:number; keyid:string; algorithm:"rsa-v1_5-sha256"|"ed25519"; signatureParams:string };
export function getSignatureKeyId(request: Request): string;
export function verifyHttpSignature(input: {
  request: Request; bodyBytes: ArrayBuffer | Uint8Array; publicKeyPem: string;
  now?: number; toleranceSeconds?: number;
}): Promise<{ valid: boolean; keyId: string; actorId: string }>;

export function buildFollow(input: { origin: string; username: string; actorUrl?: string; activityId: string; targetActor: string }): Record<string, unknown>;
export function buildUndo(input: { origin: string; username: string; actorUrl?: string; activityId: string; originalActivity: Record<string, any> }): Record<string, unknown>;
export function buildLike(input: { origin: string; username: string; actorUrl?: string; activityId: string; objectId: string }): Record<string, unknown>;
export function buildAnnounce(input: { origin: string; username: string; actorUrl?: string; activityId: string; objectId: string }): Record<string, unknown>;
export function signHttpMessageRequest(input: { url:string; method?:string; bodyBytes?:ArrayBuffer|Uint8Array; keyId:string; privateKeyPem:string; now?:number; algorithm?:"rsa-v1_5-sha256"|"ed25519" }): Promise<{contentDigest?:string;signatureInput:string;signature:string}>;
export function signHttpRequest(input: {
  url: string; method?: string; bodyBytes?: ArrayBuffer | Uint8Array; keyId: string;
  privateKeyPem: string; now?: number;
}): Promise<{ date: string; digest?: string; signature: string }>;

export interface ActivityPubMediaAttachment { type: "Image" | "Document"; mediaType: string; url: string; name?: string; }
export function normalizeMastodonMediaAttachment(value: unknown): ActivityPubMediaAttachment;
export function normalizeMastodonMediaAttachments(value: unknown): ActivityPubMediaAttachment[];

export function normalizeHashtags(value: unknown): string[];

export function normalizeAtprotoDid(value: string): string;
export function normalizeAtprotoHandle(value: string): string;
export function parseAtprotoUri(value: string): { uri: string; authority: string; collection: string; rkey: string };
export function normalizeAtprotoLabel(value: unknown, now?: number): { ver: 1; src: string; uri: string; val: string; cts: string; cid?: string; neg?: true; exp?: string; expired?: boolean };
export function normalizeAtprotoFeedGenerator(value: unknown): { uri: string; did: string; serviceEndpoint: string; displayName: string; description: string };
export function normalizeAtprotoModerationPreferences(value: unknown): { labelers: string[]; mutedAccounts: string[]; blockedAccounts: string[] };

export interface FederationWebhookEnvelope {
  version: 1;
  id: string;
  producer: string;
  type: "federation.activity.accepted" | "federation.delivery.delivered" | "federation.delivery.retrying" | "federation.delivery.dead" | "federation.actor.updated" | "federation.relationship.changed" | "federation.object.published" | "federation.object.deleted";
  created_at: string;
  data: Record<string, string | number>;
}
export function validateFederationWebhookEnvelope(value: unknown): FederationWebhookEnvelope;
export function buildFederationWebhookEnvelope(input: { id: string; producer: string; type: FederationWebhookEnvelope["type"]; createdAt?: string; data: Record<string, string | number> }): FederationWebhookEnvelope;
export function deriveFederationWebhookSecret(input: { rootSecret: string; consumerId: string }): Promise<string>;
export function signFederationWebhook(input: { bodyBytes: ArrayBuffer | Uint8Array; secret: string; eventId: string; timestamp?: number }): Promise<{ timestamp: string; eventId: string; signature: string }>;
export function verifyFederationWebhook(input: { bodyBytes: ArrayBuffer | Uint8Array; secret: string; eventId: string; timestamp: string | number; signature: string; now?: number; toleranceSeconds?: number }): Promise<{ valid: boolean; reason: string }>;

export function verifyFederationWebhookRequest(input: { bodyBytes: ArrayBuffer | Uint8Array; secret: string; headers: Headers; now?: number; toleranceSeconds?: number }): Promise<{ valid: boolean; reason: string; envelope?: FederationWebhookEnvelope }>;

export {
  FEDERATION_RELAY_VERSION,
  FEDERATION_RELAY_TTL_MS,
  FEDERATION_RELAY_MAX_ATTEMPTS,
  FEDERATION_RELAY_BASE_BACKOFF_MS,
  FEDERATION_RELAY_MAX_BACKOFF_MS,
  FEDERATION_RELAY_MAX_RECORDS,
  FEDERATION_RELAY_MAX_BYTES,
  buildFederationRelayJob,
  validateFederationRelayJob,
  buildFederationRelayAck,
  validateFederationRelayAck,
  federationRelayRetryDecision,
  isFederationRelayJobExpired,
  claimFederationRelayJob,
  dispatchOptionalFederationRelay,
  planFederationRelayCleanup,
  persistFederationRelayAckAndDelete
} from "./relay.js";

export interface MastodonPublicTimelinePost { id:string; provider_id:string; source:"mastodon-public-instance"; instance_domain:string; canonical_url:string; actor_url:string; handle:string; author:string; avatar_url:string; content_html:string; published_at:string; attachments:ActivityPubMediaAttachment[]; }
export function normalizeMastodonPublicTimeline(value: unknown, options: { instanceDomain:string; now?:number; maxAgeDays?:number; limit?:number }): MastodonPublicTimelinePost[];
