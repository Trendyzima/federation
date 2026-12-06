import test from "node:test";
import assert from "node:assert/strict";
import { ACTIVITYSTREAMS_PUBLIC, buildActor, buildNote, buildCreate, buildAcceptFollow, validateInboundActivity, parseSignatureHeader, requireHttpsUrl } from "../src/index.js";

const origin = "https://www.testagram.site";
const pem = "-----BEGIN PUBLIC KEY-----\\nZmFrZQ==\\n-----END PUBLIC KEY-----";

test("actor document uses stable HTTPS endpoints and key ownership", () => {
  const actor = buildActor({ origin, username: "trendy", displayName: "Testagram Member", publicKeyPem: pem });
  assert.equal(actor.id, "https://www.testagram.site/@trendy");
  assert.equal(actor.inbox, actor.id + "/inbox");
  assert.equal(actor.publicKey.owner, actor.id);
  assert.equal(actor.endpoints.sharedInbox, origin + "/inbox");
});

test("actor rejects unsafe origins and malformed handles", () => {
  assert.throws(() => buildActor({ origin: "http://example.com", username: "alice", publicKeyPem: pem }));
  assert.throws(() => buildActor({ origin, username: "../admin", publicKeyPem: pem }));
});

test("public Note is explicitly addressed to ActivityStreams Public", () => {
  const note = buildNote({ origin, username: "alice", postId: "post-1", content: "Hello Fediverse", published: "2026-12-06T08:00:00Z", canonicalUrl: "https://www.testagram.site/posts/post-1" });
  assert.equal(note.type, "Note");
  assert.deepEqual(note.to, [ACTIVITYSTREAMS_PUBLIC]);
  assert.deepEqual(note.cc, [origin + "/@alice/followers"]);
});

test("followers-only Note does not use Public addressing", () => {
  const note = buildNote({ origin, username: "alice", postId: "post-2", content: "Followers", published: "2026-12-06T08:00:00Z", canonicalUrl: "https://www.testagram.site/posts/post-2", followersOnly: true });
  assert.deepEqual(note.to, [origin + "/@alice/followers"]);
  assert.deepEqual(note.cc, []);
});

test("Create actor and Note attribution must agree", () => {
  const note = buildNote({ origin, username: "alice", postId: "post-3", content: "Hello", published: "2026-12-06T08:00:00Z", canonicalUrl: "https://www.testagram.site/posts/post-6", canonicalUrl: "https://www.testagram.site/posts/post-5", canonicalUrl: "https://www.testagram.site/posts/post-4", canonicalUrl: "https://www.testagram.site/posts/post-3" });
  const create = buildCreate({ origin, username: "alice", activityId: "activity-1", note });
  assert.equal(create.actor, note.attributedTo);
  assert.equal(validateInboundActivity(create).type, "Create");
  assert.throws(() => buildCreate({ origin, username: "bob", activityId: "activity-2", note }));
});

test("inbound Note attribution mismatch is rejected", () => {
  const note = buildNote({ origin, username: "alice", postId: "post-4", content: "Hello", published: "2026-12-06T08:00:00Z" });
  const create = buildCreate({ origin, username: "alice", activityId: "activity-3", note });
  create.object.attributedTo = "https://evil.example/@mallory";
  assert.throws(() => validateInboundActivity(create));
});

test("inbound activities require HTTPS identifiers and bounded content", () => {
  const note = buildNote({ origin, username: "alice", postId: "post-5", content: "Hello", published: "2026-12-06T08:00:00Z" });
  const create = buildCreate({ origin, username: "alice", activityId: "activity-4", note });
  create.object.content = "x".repeat(20001);
  assert.throws(() => validateInboundActivity(create));
  assert.throws(() => requireHttpsUrl("http://remote.example/inbox"));
});

test("Follow target is validated and Accept references remote actor", () => {
  const accept = buildAcceptFollow({ origin, username: "alice", activityId: "accept-1", follower: "https://remote.example/users/bob" });
  assert.equal(accept.type, "Accept");
  assert.equal(accept.actor, origin + "/@alice");
  assert.equal(accept.object.actor, "https://remote.example/users/bob");
  assert.throws(() => validateInboundActivity({ id: "https://remote.example/f/1", type: "Follow", actor: "https://remote.example/@bob", object: "http://testagram.site/@alice" }));
});

test("HTTP Signature parser rejects missing required fields and unsupported algorithms", () => {
  assert.equal(parseSignatureHeader('keyId="https://remote.example/@a#main-key",algorithm="rsa-sha256",headers="(request-target) host date digest",signature="YWJj"').algorithm, "rsa-sha256");
  assert.throws(() => parseSignatureHeader('keyId="https://remote.example/@a#main-key",algorithm="ed25519",headers="date",signature="YWJj"'));
  assert.throws(() => parseSignatureHeader('keyId="https://remote.example/@a#main-key"'));
});
