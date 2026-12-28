export const FEDERATION_RELAY_VERSION: 1;
export const FEDERATION_RELAY_TTL_MS: number;
export const FEDERATION_RELAY_MAX_ATTEMPTS: number;
export const FEDERATION_RELAY_BASE_BACKOFF_MS: number;
export const FEDERATION_RELAY_MAX_BACKOFF_MS: number;
export const FEDERATION_RELAY_MAX_RECORDS: number;
export const FEDERATION_RELAY_MAX_BYTES: number;
export interface FederationRelayJob {
  version: 1; id: string; delivery_id: string; activity_id: string; idempotency_key: string;
  created_at: string; expires_at: string; attempt: number;
}
export interface FederationRelayAck {
  version: 1; job_id: string; delivery_id: string; idempotency_key: string;
  outcome: "delivered" | "retry" | "dead" | "expired"; attempt: number; acknowledged_at: string; http_status?: number;
}
export function buildFederationRelayJob(input: { id: string; deliveryId: string; activityId: string; idempotencyKey: string; createdAt?: string; expiresAt?: string; attempt?: number }): FederationRelayJob;
export function validateFederationRelayJob(value: unknown, now?: number): FederationRelayJob;
export function buildFederationRelayAck(input: { jobId: string; deliveryId: string; idempotencyKey: string; outcome: FederationRelayAck["outcome"]; attempt: number; acknowledgedAt?: string; httpStatus?: number }): FederationRelayAck;
export function validateFederationRelayAck(value: unknown): FederationRelayAck;
export function federationRelayRetryDecision(input: { attempt: number; httpStatus?: number; timedOut?: boolean; now?: number; jitter?: number }): { retry: boolean; outcome: "retry" | "dead"; nextAttempt: number | null; retryAt: Date | null };
export function planFederationRelayCleanup(entries: Array<{ id: string; bytes: number; createdAt: string; expiresAt: string }>, options?: { now?: number; maxRecords?: number; maxBytes?: number }): { removeIds: string[]; remainingRecords: number; remainingBytes: number };
export function persistFederationRelayAckAndDelete(input: { store: { persistAcknowledgment(ack: FederationRelayAck): Promise<unknown>; deleteJob(id: string): Promise<unknown> }; job: FederationRelayJob; ack: FederationRelayAck }): Promise<{ acknowledged: true; deleted: true }>;

export function isFederationRelayJobExpired(job: FederationRelayJob, now?: number): boolean;
export function claimFederationRelayJob(input: { store: { claimJob(idempotencyKey: string, jobId: string, expiresAt: string): Promise<boolean> }; job: FederationRelayJob; now?: number }): Promise<{ accepted: boolean; duplicate?: boolean; reason?: "expired" | "duplicate" }>;

export function dispatchOptionalFederationRelay(input: {
  job: FederationRelayJob;
  relay?: { isAvailable(): Promise<boolean>; offer(job: FederationRelayJob): Promise<{ accepted: boolean; jobId?: string; definitive?: boolean }> };
  direct(job: FederationRelayJob): Promise<unknown>;
}): Promise<{ path: "direct" | "relay"; outcome: "completed" | "completed_after_relay_rejection" | "accepted_pending_ack" | "acceptance_unknown"; result?: unknown; receipt?: unknown }>;
