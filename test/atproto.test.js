import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeAtprotoDid,
  normalizeAtprotoHandle,
  parseAtprotoUri,
  normalizeAtprotoLabel,
  normalizeAtprotoFeedGenerator,
  normalizeAtprotoModerationPreferences
} from "../src/index.js";

test("AT identity primitives validate DIDs and normalized handles", () => {
  assert.equal(normalizeAtprotoDid("did:plc:abc123"), "did:plc:abc123");
  assert.equal(normalizeAtprotoDid("did:web:example.com"), "did:web:example.com");
  assert.equal(normalizeAtprotoHandle("Alice.Example.com"), "alice.example.com");
  assert.throws(() => normalizeAtprotoDid("https://example.com"), /DID/);
  assert.throws(() => normalizeAtprotoHandle("not a handle"), /handle/);
});

test("AT URI parser requires a collection and record key", () => {
  assert.deepEqual(parseAtprotoUri("at://did:plc:abc123/app.bsky.feed.post/record-1"), {
    uri: "at://did:plc:abc123/app.bsky.feed.post/record-1",
    authority: "did:plc:abc123",
    collection: "app.bsky.feed.post",
    rkey: "record-1"
  });
  assert.throws(() => parseAtprotoUri("at://did:plc:abc123"), /collection record/);
  assert.throws(() => parseAtprotoUri("at://did:plc:abc123/app.bsky.feed.post/x?admin=true"), /AT URI/);
});

test("AT labels preserve expiry and negation lifecycle without claiming signature verification", () => {
  const label = normalizeAtprotoLabel({
    ver: 1,
    src: "did:plc:labeler",
    uri: "at://did:plc:author/app.bsky.feed.post/post-1",
    val: "misleading-info",
    cts: "2026-01-01T00:00:00.000Z",
    exp: "2027-01-01T00:00:00.000Z",
    neg: true
  }, Date.parse("2026-06-01T00:00:00.000Z"));
  assert.equal(label.neg, true);
  assert.equal(label.expired, false);
  assert.equal(label.val, "misleading-info");
  assert.equal(normalizeAtprotoLabel({ src: "did:plc:labeler", uri: "did:plc:author", val: "!hide", cts: "2026-01-01" }).val, "!hide");
  assert.throws(() => normalizeAtprotoLabel({ src: "did:plc:labeler", uri: "did:plc:author", val: "Bad Label", cts: "2026-01-01" }), /label value/);
  assert.throws(() => normalizeAtprotoLabel({ src: "did:plc:labeler", uri: "did:plc:author", val: "spam", cts: "2026-01-01", exp: "2025-01-01" }), /expiry/);
});

test("feed-generator declaration requires its protocol collection and safe HTTPS endpoint", () => {
  const feed = normalizeAtprotoFeedGenerator({
    uri: "at://did:plc:creator/app.bsky.feed.generator/tech",
    did: "did:plc:generator",
    serviceEndpoint: "https://feeds.example.com",
    displayName: "Tech feed",
    description: "A curated technology feed"
  });
  assert.equal(feed.serviceEndpoint, "https://feeds.example.com/");
  assert.throws(() => normalizeAtprotoFeedGenerator({
    uri: "at://did:plc:creator/app.bsky.feed.post/post-1",
    did: "did:plc:generator",
    serviceEndpoint: "https://feeds.example.com",
    displayName: "Tech"
  }), /feed-generator/);
  assert.throws(() => normalizeAtprotoFeedGenerator({
    uri: "at://did:plc:creator/app.bsky.feed.generator/tech",
    did: "did:plc:generator",
    serviceEndpoint: "http://feeds.example.com",
    displayName: "Tech"
  }), /HTTPS/);
});

test("moderation preferences are bounded, deduplicated and typed as DIDs", () => {
  assert.deepEqual(normalizeAtprotoModerationPreferences({
    labelers: ["did:plc:one", "did:plc:one"],
    mutedAccounts: ["did:web:muted.example"],
    blockedAccounts: []
  }), {
    labelers: ["did:plc:one"],
    mutedAccounts: ["did:web:muted.example"],
    blockedAccounts: []
  });
  assert.throws(() => normalizeAtprotoModerationPreferences({ labelers: ["not-a-did"] }), /DID/);
});
