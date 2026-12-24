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
