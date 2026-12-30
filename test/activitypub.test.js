import test from "node:test";
import assert from "node:assert/strict";
import { ACTIVITYSTREAMS_PUBLIC, buildActor, buildNote, buildExternalVideo, buildCreate, buildAcceptFollow, buildFollow, buildUndo, buildUpdate, buildLike, buildAnnounce, signHttpRequest, signHttpMessageRequest, verifyHttpSignature, validateInboundActivity, parseSignatureHeader, parseMessageSignatureInput, requireHttpsUrl, normalizeMastodonMediaAttachment, normalizeMastodonMediaAttachments, normalizeHashtags, normalizeMastodonPublicTimeline } from "../src/index.js";

const origin = "https://www.testagram.site";
const pem = "-----BEGIN PUBLIC KEY-----\nZmFrZQ==\n-----END PUBLIC KEY-----";
const makeNote = (id, username = "alice") => buildNote({
  origin, username, postId: id, content: "Hello Fediverse",
  published: "2026-12-06T08:00:00Z",
  canonicalUrl: `https://www.testagram.site/posts/${id}`
});

test("external YouTube videos retain source attribution without embedding copied media", () => {
  const video = buildExternalVideo({
    origin, username: "alice", postId: "youtube-abcdefghijk",
    title: "Original YouTube title", summary: "Original description",
    published: "2026-12-12T10:00:00Z",
    canonicalUrl: "https://www.youtube.com/watch?v=abcdefghijk"
  });
  assert.equal(video.type, "Video");
  assert.equal(video.attributedTo, origin + "/@alice");
  assert.deepEqual(video.url, { type: "Link", href: "https://www.youtube.com/watch?v=abcdefghijk", mediaType: "text/html" });
  assert.equal("contentUrl" in video, false);
  assert.throws(() => buildExternalVideo({
    origin, username: "alice", postId: "bad", title: "Bad",
    published: "2026-12-12T10:00:00Z", canonicalUrl: "https://example.com/video.mp4"
  }), /Unsupported external video source/);
});

test("actor document uses stable HTTPS endpoints and key ownership", () => {
  const actor = buildActor({ origin, username: "trendy", displayName: "Testagram Member", publicKeyPem: pem });
  assert.equal(actor.id, "https://www.testagram.site/@trendy");
  assert.equal(actor.inbox, actor.id + "/inbox");
  assert.equal(actor.publicKey.owner, actor.id);
  assert.equal(actor.endpoints.sharedInbox, origin + "/inbox");
});

test("ActivityPub actor identity remains independent of Blogger publishing destinations", () => {
  const first = buildActor({ origin, username: "alice", displayName: "Alice", publicKeyPem: pem });
  const renamed = buildActor({ origin, username: "alice", displayName: "Alice Updated", publicKeyPem: pem });
  assert.equal(first.id, origin + "/@alice");
  assert.equal(renamed.id, first.id);
  assert.equal(Object.hasOwn(first, "blogId"), false);
  assert.equal(Object.hasOwn(first, "bloggerId"), false);
});

test("actor publishes an optional HTTPS profile photo", () => {
  const actor = buildActor({ origin, username: "trendy", publicKeyPem: pem, iconUrl: "https://cdn.testagram.site/avatar.jpg" });
  assert.deepEqual(actor.icon, { type: "Image", url: "https://cdn.testagram.site/avatar.jpg" });
  assert.throws(() => buildActor({ origin, username: "trendy", publicKeyPem: pem, iconUrl: "http://cdn.testagram.site/avatar.jpg" }));
});

test("actor rejects unsafe origins and malformed handles", () => {
  assert.throws(() => buildActor({ origin: "http://example.com", username: "alice", publicKeyPem: pem }));
  assert.throws(() => buildActor({ origin, username: "../admin", publicKeyPem: pem }));
});

test("public Note is explicitly addressed to ActivityStreams Public", () => {
  const note = makeNote("post-1");
  assert.equal(note.type, "Note");
  assert.deepEqual(note.to, [ACTIVITYSTREAMS_PUBLIC]);
  assert.deepEqual(note.cc, [origin + "/@alice/followers"]);
  assert.equal(note.url, "https://www.testagram.site/posts/post-1");
});

test("followers-only Notes are rejected instead of being exported to remote servers", () => {
  assert.throws(() => buildNote({
    origin, username: "alice", postId: "post-2", content: "Followers",
    published: "2026-12-06T08:00:00Z",
    canonicalUrl: "https://www.testagram.site/posts/post-2", followersOnly: true
  }), /Only explicitly public content can be federated/);
});

test("followers-only media is rejected even when its source URL is valid HTTPS", () => {
  assert.throws(() => buildNote({
    origin, username: "alice", postId: "followers-media-1", content: "Private to followers",
    published: "2026-12-16T08:00:00Z",
    canonicalUrl: origin + "/posts/followers-media-1",
    followersOnly: true,
    attachments: [{ type: "image", url: "https://media.example/followers-only.jpg", mime_type: "image/jpeg" }]
  }), /Only explicitly public content can be federated/);
});

test("Create actor and Note attribution must agree", () => {
  const note = makeNote("post-3");
  const create = buildCreate({ origin, username: "alice", activityId: "activity-1", note });
  assert.equal(create.actor, note.attributedTo);
  assert.equal(validateInboundActivity(create).type, "Create");
  assert.throws(() => buildCreate({ origin, username: "bob", activityId: "activity-2", note }));
});

test("Create rejects a Note addressed only to followers", () => {
  const note = makeNote("private-create-1");
  note.to = [origin + "/@alice/followers"];
  note.cc = [];
  assert.throws(() => buildCreate({ origin, username: "alice", activityId: "private-create-1", note }),
    /Create must contain an explicitly public Note/);
});

test("inbound Note attribution mismatch is rejected", () => {
  const create = buildCreate({ origin, username: "alice", activityId: "activity-3", note: makeNote("post-4") });
  create.object.attributedTo = "https://evil.example/@mallory";
  assert.throws(() => validateInboundActivity(create));
});

test("inbound activities require HTTPS identifiers and bounded content", () => {
  const create = buildCreate({ origin, username: "alice", activityId: "activity-4", note: makeNote("post-5") });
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

test("outbound activity builders preserve actor ownership and target identity", () => {
  const follow = buildFollow({ origin, username: "alice", activityId: "follow-1", targetActor: "https://remote.example/users/bob" });
  assert.equal(follow.type, "Follow");
  assert.equal(follow.actor, origin + "/@alice");
  const undo = buildUndo({ origin, username: "alice", activityId: "undo-1", originalActivity: follow });
  assert.equal(undo.object.id, follow.id);
  assert.equal(buildLike({ origin, username: "alice", activityId: "like-1", objectId: "https://remote.example/objects/1" }).type, "Like");
  assert.equal(buildAnnounce({ origin, username: "alice", activityId: "boost-1", objectId: "https://remote.example/objects/1" }).type, "Announce");
  assert.throws(() => buildUndo({ origin, username: "bob", activityId: "undo-2", originalActivity: follow }));
});

test("outbound HTTP signatures verify against the matching public key and body", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const toPem = (bytes, label) => `-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----`;
  const privatePem = toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY");
  const publicPem = toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY");
  const body = new TextEncoder().encode(JSON.stringify({ type: "Follow" }));
  const url = "https://remote.example/inbox?x=1";
  const signed = await signHttpRequest({ url, method: "POST", bodyBytes: body, keyId: origin + "/@alice#main-key", privateKeyPem: privatePem });
  const request = new Request(url, { method: "POST", headers: { Host: "remote.example", Date: signed.date, Digest: signed.digest, Signature: signed.signature }, body });
  const result = await verifyHttpSignature({ request, bodyBytes: body, publicKeyPem: publicPem });
  assert.equal(result.valid, true);
  assert.equal(result.actorId, origin + "/@alice");
  const tampered = new TextEncoder().encode("tampered");
  await assert.rejects(() => verifyHttpSignature({ request, bodyBytes: tampered, publicKeyPem: publicPem }));
});

test("Accept and Reject responses must refer to a Follow by the signed actor", () => {
  const follow = buildFollow({ origin, username: "alice", activityId: "follow-response", targetActor: "https://remote.example/users/bob" });
  const accept = { id: "https://remote.example/activities/accept-1", type: "Accept", actor: "https://remote.example/users/bob", object: follow };
  assert.equal(validateInboundActivity(accept).type, "Accept");
  const reject = { ...accept, id: "https://remote.example/activities/reject-1", type: "Reject" };
  assert.equal(validateInboundActivity(reject).type, "Reject");
  assert.throws(() => validateInboundActivity({ ...accept, object: { ...follow, object: "https://evil.example/@mallory" } }));
});


test("outbound Update builder preserves actor identity and public Note attribution", () => {
  const actor = buildActor({ origin, username: "alice", publicKeyPem: pem });
  const actorUpdate = buildUpdate({ origin, username: "alice", activityId: "update-actor-1",
    object: { ...actor, name: "Alice Updated" } });
  assert.equal(actorUpdate.type, "Update");
  assert.equal(actorUpdate.actor, actor.id);
  assert.equal(actorUpdate.object.id, actor.id);
  assert.deepEqual(actorUpdate.to, [ACTIVITYSTREAMS_PUBLIC]);

  const note = makeNote("update-outbound-1");
  const noteUpdate = buildUpdate({ origin, username: "alice", activityId: "update-note-1",
    object: { ...note, content: "Edited public post" } });
  assert.equal(noteUpdate.object.id, note.id);
  assert.equal(noteUpdate.object.content, "Edited public post");
  assert.throws(() => buildUpdate({ origin, username: "bob", activityId: "update-actor-2",
    object: { ...actor, name: "Attempted takeover" } }), /Actor Update must update the signing actor/);
  assert.throws(() => buildUpdate({ origin, username: "alice", activityId: "update-note-2",
    object: { ...note, to: [origin + "/@alice/followers"], cc: [] } }), /Only explicitly public Notes/);
});

test("Update accepts a signed actor profile update with actor-owned keys", () => {
  const actor = buildActor({ origin, username: "alice", publicKeyPem: pem });
  const update = { id: origin + "/ap/activities/update-1", type: "Update", actor: actor.id,
    object: { ...actor, publicKey: { ...actor.publicKey, owner: actor.id } } };
  assert.equal(validateInboundActivity(update).type, "Update");
  assert.throws(() => validateInboundActivity({ ...update, object: { ...update.object, id: "https://evil.example/@mallory" } }));
  assert.throws(() => validateInboundActivity({ ...update, object: { ...update.object, publicKey: { ...actor.publicKey, owner: "https://evil.example/@mallory" } } }));
});

test("Update accepts only Notes attributed to the signing actor", () => {
  const note = makeNote("update-note-1");
  const update = { id: origin + "/ap/activities/update-note-1", type: "Update", actor: note.attributedTo,
    object: { ...note, content: "Edited from Mastodon" } };
  assert.equal(validateInboundActivity(update).object.content, "Edited from Mastodon");
  assert.throws(() => validateInboundActivity({ ...update, object: { ...update.object, attributedTo: "https://evil.example/@mallory" } }));
  assert.throws(() => validateInboundActivity({ ...update, object: { ...update.object, content: "x".repeat(20001) } }));
});


test("Authorized Fetch GET signatures use request-target, host and date without a POST Digest", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const toPem = (bytes, label) => `-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----`;
  const privateKeyPem = toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY");
  const publicKeyPem = toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY");
  const url = "https://mastodon.example/users/authorized-fetch?format=activity";
  const signed = await signHttpRequest({url,method:"GET",bodyBytes:new Uint8Array(),keyId:origin+"/@alice#main-key",privateKeyPem});
  assert.equal(signed.digest,undefined);
  assert.match(signed.signature,/headers="\(request-target\) host date"/);
  const request = new Request(url,{method:"GET",headers:{Host:"mastodon.example",Date:signed.date,Signature:signed.signature}});
  const verified = await verifyHttpSignature({request,bodyBytes:new Uint8Array(),publicKeyPem});
  assert.equal(verified.valid,true);
  assert.equal(verified.actorId,origin+"/@alice");
});


test("RFC9421 HTTP Message Signatures verify signed ActivityPub POST and Authorized Fetch GET requests", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const toPem = (bytes, label) => `-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----`;
  const privateKeyPem = toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY");
  const publicKeyPem = toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY");
  const keyId=origin+"/@alice#main-key";
  const postUrl="https://mastodon.example/inbox?delivery=1";
  const postBody=new TextEncoder().encode('{"type":"Create"}');
  const postSigned=await signHttpMessageRequest({url:postUrl,method:"POST",bodyBytes:postBody,keyId,privateKeyPem});
  const postRequest=new Request(postUrl,{method:"POST",body:postBody,headers:{"Content-Digest":postSigned.contentDigest,"Signature-Input":postSigned.signatureInput,"Signature":postSigned.signature}});
  const postVerified=await verifyHttpSignature({request:postRequest,bodyBytes:postBody,publicKeyPem});
  assert.equal(postVerified.valid,true);
  assert.equal(postVerified.actorId,origin+"/@alice");

  const getUrl="https://mastodon.example/users/alice?format=activity";
  const getSigned=await signHttpMessageRequest({url:getUrl,method:"GET",bodyBytes:new Uint8Array(),keyId,privateKeyPem});
  assert.equal(getSigned.contentDigest,undefined);
  const getRequest=new Request(getUrl,{method:"GET",headers:{"Signature-Input":getSigned.signatureInput,"Signature":getSigned.signature}});
  const getVerified=await verifyHttpSignature({request:getRequest,bodyBytes:new Uint8Array(),publicKeyPem});
  assert.equal(getVerified.valid,true);
});


test("RFC9421 @query is the empty string when the target URI has no query component", async () => {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5", modulusLength: 2048,
    publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const toPem = (bytes, label) => `-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----`;
  const privateKeyPem = toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY");
  const publicKeyPem = toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY");
  const url = "https://remote.example/inbox";
  const keyId = origin + "/@alice#main-key";
  const now = Date.now();
  const created = Math.floor(now / 1000);
  const body = new TextEncoder().encode('{"type":"Create"}');
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const digestValue = btoa(String.fromCharCode(...digest));
  const contentDigest = `sha-256=:${digestValue}:`;
  const signatureParams = `("@method" "@target-uri" "@query" "content-digest");created=${created};keyid="${keyId}";alg="rsa-v1_5-sha256"`;
  const canonical = `"@method": POST\n"@target-uri": ${url}\n"@query": \n"content-digest": ${contentDigest}\n"@signature-params": ${signatureParams}`;
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(canonical)));
  const request = new Request(url, {
    method: "POST", body,
    headers: {
      "Content-Digest": contentDigest,
      "Signature-Input": `sig1=${signatureParams}`,
      "Signature": `sig1=:${btoa(String.fromCharCode(...signature))}:`
    }
  });
  const verified = await verifyHttpSignature({ request, bodyBytes: body, publicKeyPem, now });
  assert.equal(verified.valid, true);
  assert.equal(verified.actorId, origin + "/@alice");
});

test("Mastodon REST media attachments normalize to ActivityPub metadata without fetching binaries", () => {
  const attachments = normalizeMastodonMediaAttachments([
    { id: "1", type: "image", url: "https://media.example/files/photo.jpg", remote_url: "https://media.example/files/photo.jpg", mime_type: "image/jpeg", description: "Photo" },
    { id: "2", type: "video", url: "https://media.example/files/clip.mp4", mime_type: "video/mp4", description: "Clip" },
    { id: "3", type: "gifv", url: "https://media.example/files/loop.mp4", mime_type: "video/mp4" }
  ]);
  assert.deepEqual(attachments.map(x => x.type), ["Image", "Document", "Document"]);
  assert.equal(attachments[0].name, "Photo");
  assert.equal(attachments[1].mediaType, "video/mp4");
  assert.throws(() => normalizeMastodonMediaAttachment({ type: "image", url: "http://media.example/a.jpg", mime_type: "image/jpeg" }));
  assert.throws(() => normalizeMastodonMediaAttachment({ type: "video", url: "https://media.example/a.jpg", mime_type: "image/jpeg" }));
  assert.throws(() => normalizeMastodonMediaAttachments(Array(21).fill({ type: "image", url: "https://media.example/a.jpg", mime_type: "image/jpeg" })));
});
test("Testagram ActivityPub Notes can export verified media metadata to Mastodon-compatible servers", () => {
  const note = buildNote({ origin, username: "alice", postId: "post-media", content: "Video",
    published: "2026-12-06T08:00:00Z", canonicalUrl: "https://www.testagram.site/posts/post-media",
    attachments: [{ type: "video", url: "https://media.example/clip.mp4", mime_type: "video/mp4" }] });
  assert.equal(note.attachment.length, 1);
  assert.equal(note.attachment[0].type, "Document");
  assert.equal(note.attachment[0].mediaType, "video/mp4");
});
test("Inbound Mastodon ActivityPub media attachments are bounded and type-checked", () => {
  const create = buildCreate({ origin, username: "alice", activityId: "mastodon-media-1", note: makeNote("mastodon-media-post") });
  create.object.attachment = [
    { type: "Document", mediaType: "video/mp4", url: "https://media.mastodon.example/cache/video.mp4", name: "Video" },
    { type: "Image", mediaType: "image/jpeg", url: [{ type: "Link", href: "https://media.mastodon.example/cache/photo.jpg" }] }
  ];
  assert.equal(validateInboundActivity(create).object.attachment.length, 2);
  const bad = structuredClone(create); bad.object.attachment[0].url = "http://127.0.0.1/private";
  assert.throws(() => validateInboundActivity(bad));
  const mismatch = structuredClone(create); mismatch.object.attachment[0].type = "Video"; mismatch.object.attachment[0].mediaType = "image/jpeg";
  assert.throws(() => validateInboundActivity(mismatch));
  const oversized = structuredClone(create); oversized.object.attachment = Array(21).fill(create.object.attachment[0]);
  assert.throws(() => validateInboundActivity(oversized));
});


test("Mastodon-compatible hashtag tags are normalized, deduplicated and safely serialized", () => {
  const note = buildNote({ origin, username: "alice", postId: "tagged", content: "Kenya creators", published: "2026-12-06T08:00:00Z", canonicalUrl: "https://www.testagram.site/posts/tagged", hashtags: ["#Kenya", "technology", "KENYA", "AI_Community"] });
  assert.deepEqual(note.tag.map(item => item.name), ["#Kenya", "#technology", "#AI_Community"]);
  assert.equal(note.tag[0].type, "Hashtag");
  assert.equal(note.tag[0].href, origin + "/tags/Kenya");
  const inbound = buildCreate({ origin, username: "alice", activityId: "tagged-create", note });
  assert.equal(validateInboundActivity(inbound).type, "Create");
  assert.throws(() => normalizeHashtags(["bad tag"]));
  assert.throws(() => normalizeHashtags(["a"]));
  assert.throws(() => normalizeHashtags(Array.from({ length: 31 }, (_, i) => "tag" + i)));
  const poisoned = structuredClone(inbound);
  poisoned.object.tag[0].href = "http://evil.example/tag";
  assert.throws(() => validateInboundActivity(poisoned));
  const duplicate = structuredClone(inbound);
  duplicate.object.tag.push({ ...duplicate.object.tag[0], name: "#kenya" });
  assert.throws(() => validateInboundActivity(duplicate));
});


test("protocol builders preserve an explicit immutable same-origin actor URL", () => {
  const actorUrl = origin + "/ap/actors/member-123";
  const actor = buildActor({ origin, username: "alice", actorUrl, publicKeyPem: pem });
  assert.equal(actor.id, actorUrl);
  assert.equal(actor.inbox, actorUrl + "/inbox");
  assert.equal(actor.outbox, actorUrl + "/outbox");
  assert.equal(actor.followers, actorUrl + "/followers");
  assert.equal(actor.publicKey.id, actorUrl + "#main-key");
  assert.equal(actor.publicKey.owner, actorUrl);

  const note = buildNote({
    origin, username: "alice", actorUrl, postId: "stable-post",
    content: "Stable actor content", published: "2026-12-14T10:00:00Z",
    canonicalUrl: origin + "/posts/stable-post"
  });
  assert.equal(note.attributedTo, actorUrl);
  assert.deepEqual(note.cc, [actorUrl + "/followers"]);
  const create = buildCreate({ origin, username: "alice", actorUrl, activityId: "stable-create", note });
  assert.equal(create.actor, actorUrl);
  assert.equal(create.object.attributedTo, actorUrl);

  const follow = buildFollow({ origin, username: "alice", actorUrl, activityId: "stable-follow", targetActor: "https://remote.example/users/bob" });
  assert.equal(follow.actor, actorUrl);
  const undo = buildUndo({ origin, username: "alice", actorUrl, activityId: "stable-undo", originalActivity: follow });
  assert.equal(undo.actor, actorUrl);
  const accept = buildAcceptFollow({ origin, username: "alice", actorUrl, activityId: "stable-accept", follower: "https://remote.example/users/bob" });
  assert.equal(accept.actor, actorUrl);
  assert.equal(accept.object.object, actorUrl);
  assert.equal(buildLike({ origin, username: "alice", actorUrl, activityId: "stable-like", objectId: "https://remote.example/objects/1" }).actor, actorUrl);
  assert.equal(buildAnnounce({ origin, username: "alice", actorUrl, activityId: "stable-announce", objectId: "https://remote.example/objects/1" }).actor, actorUrl);

  const video = buildExternalVideo({
    origin, username: "alice", actorUrl, postId: "stable-video",
    title: "Source video", published: "2026-12-14T10:00:00Z",
    canonicalUrl: "https://www.youtube.com/watch?v=abcdefghijk"
  });
  assert.equal(video.attributedTo, actorUrl);
});

test("protocol actor URL overrides cannot escape the configured origin or add query/hash identity", () => {
  const options = { origin, username: "alice", publicKeyPem: pem };
  assert.throws(() => buildActor({ ...options, actorUrl: "https://remote.example/ap/actors/attacker" }), /configured origin/);
  assert.throws(() => buildActor({ ...options, actorUrl: origin + "/ap/actors/member-123?alias=1" }), /configured origin/);
  assert.throws(() => buildActor({ ...options, actorUrl: origin + "/ap/actors/member-123#alias" }), /configured origin/);
});


test("RFC9421 Ed25519 signs and verifies POST bodies and rejects tampering", async () => {
  const pair=await crypto.subtle.generateKey({name:"Ed25519"},true,["sign","verify"]);
  const toPem=(bytes,label)=>`-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----`;
  const privateKeyPem=toPem(await crypto.subtle.exportKey("pkcs8",pair.privateKey),"PRIVATE KEY");
  const publicKeyPem=toPem(await crypto.subtle.exportKey("spki",pair.publicKey),"PUBLIC KEY");
  const body=new TextEncoder().encode('{"type":"Create","actor":"https://remote.example/@bob"}');
  const url="https://mastodon.example/inbox";
  const keyId=origin+"/@alice#main-key";
  const signed=await signHttpMessageRequest({url,method:"POST",bodyBytes:body,keyId,privateKeyPem,algorithm:"ed25519"});
  assert.match(signed.signatureInput,/alg="ed25519"/);
  const request=new Request(url,{method:"POST",body,headers:{"Content-Digest":signed.contentDigest,"Signature-Input":signed.signatureInput,"Signature":signed.signature}});
  const verified=await verifyHttpSignature({request,bodyBytes:body,publicKeyPem});
  assert.equal(verified.valid,true);
  await assert.rejects(()=>verifyHttpSignature({request,bodyBytes:new TextEncoder().encode("tampered"),publicKeyPem}));
});

test("RFC9421 Ed25519 Authorized Fetch GET does not require Content-Digest", async () => {
  const pair=await crypto.subtle.generateKey({name:"Ed25519"},true,["sign","verify"]);
  const toPem=(bytes,label)=>`-----BEGIN ${label}-----\n${btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g).join("\n")}\n-----END ${label}-----`;
  const privateKeyPem=toPem(await crypto.subtle.exportKey("pkcs8",pair.privateKey),"PRIVATE KEY");
  const publicKeyPem=toPem(await crypto.subtle.exportKey("spki",pair.publicKey),"PUBLIC KEY");
  const url="https://mastodon.example/users/alice";
  const signed=await signHttpMessageRequest({url,method:"GET",keyId:origin+"/@alice#main-key",privateKeyPem,algorithm:"ed25519"});
  assert.equal(signed.contentDigest,undefined);
  const request=new Request(url,{method:"GET",headers:{"Signature-Input":signed.signatureInput,"Signature":signed.signature}});
  const verified=await verifyHttpSignature({request,bodyBytes:new Uint8Array(),publicKeyPem});
  assert.equal(verified.valid,true);
});

test("RFC9421 parser rejects duplicate covered components, invalid timestamps and unknown algorithms", () => {
  const keyId=origin+"/@alice#main-key";
  assert.throws(()=>parseMessageSignatureInput(`sig1=("@method" "@method");created=1;keyid="${keyId}"`),/Duplicate/);
  assert.throws(()=>parseMessageSignatureInput(`sig1=("@method");created=0;keyid="${keyId}"`),/created time/);
  assert.throws(()=>parseMessageSignatureInput(`sig1=("@method");created=1;keyid="${keyId}";alg="sha-1"`),/Unsupported/);
});

test("profile photo updates preserve stable actor identity while changing the ActivityPub icon",()=>{
 const actorUrl=origin+"/ap/actors/member-123";
 const oldActor=buildActor({origin,username:"alice",actorUrl,displayName:"Alice",publicKeyPem:pem,iconUrl:"https://media.testagram.site/avatar-old.jpg"});
 const newActor=buildActor({origin,username:"alice",actorUrl,displayName:"Alice",publicKeyPem:pem,iconUrl:"https://media.testagram.site/avatar-new.jpg"});
 assert.equal(newActor.id,oldActor.id);
 assert.equal(newActor.inbox,oldActor.inbox);
 assert.equal(newActor.publicKey.id,oldActor.publicKey.id);
 assert.equal(oldActor.icon.url,"https://media.testagram.site/avatar-old.jpg");
 assert.equal(newActor.icon.url,"https://media.testagram.site/avatar-new.jpg");
 assert.throws(()=>buildActor({origin,username:"alice",actorUrl,publicKeyPem:pem,iconUrl:"http://media.testagram.site/avatar.jpg"}),/Unsafe profile photo URL/);
});


test("Mastodon public instance adapter admits only fresh public local top-level statuses", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const status = (overrides = {}) => ({
    id: "123", url: "https://mastodon.example/@alice/123", visibility: "public",
    created_at: "2026-12-30T11:00:00Z", content: "<p>Hello federation</p>",
    account: { acct: "alice", username: "alice", display_name: "Alice", url: "https://mastodon.example/@alice", avatar: "https://cdn.example/avatar.png" },
    media_attachments: [{ type: "image", mime_type: "image/png", url: "https://cdn.example/photo.png", description: "A photo" }],
    ...overrides
  });
  const result = normalizeMastodonPublicTimeline([
    status(),
    status({ id: "private", url: "https://mastodon.example/@alice/private", visibility: "private" }),
    status({ id: "reply", url: "https://mastodon.example/@alice/reply", in_reply_to_id: "1" }),
    status({ id: "remote", url: "https://mastodon.example/@bob/remote", account: { acct: "bob@other.example", username: "bob", url: "https://other.example/@bob" } }),
    status({ id: "old", url: "https://mastodon.example/@alice/old", created_at: "2026-11-01T00:00:00Z" }),
    status({ id: "future", url: "https://mastodon.example/@alice/future", created_at: "2027-01-01T00:00:00Z" })
  ], { instanceDomain: "mastodon.example", now, maxAgeDays: 14, limit: 10 });
  assert.equal(result.length, 1);
  assert.equal(result[0].source, "mastodon-public-instance");
  assert.equal(result[0].instance_domain, "mastodon.example");
  assert.equal(result[0].actor_url, "https://mastodon.example/@alice");
  assert.equal(result[0].handle, "@alice@mastodon.example");
  assert.equal(result[0].attachments[0].mediaType, "image/png");
  assert.equal(result[0].content_html, "<p>Hello federation</p>");
});

test("Mastodon public instance adapter deduplicates, bounds output and skips malformed remote items", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const make = id => ({
    id, url: "https://mastodon.example/@alice/" + id, visibility: "public",
    created_at: "2026-12-30T11:00:00Z", content: "<p>Public post</p>",
    account: { acct: "alice", url: "https://mastodon.example/@alice", username: "alice" },
    media_attachments: []
  });
  const result = normalizeMastodonPublicTimeline([make("1"), make("1"), make("2"), make("3")],
    { instanceDomain: "mastodon.example", now, limit: 2 });
  assert.deepEqual(result.map(item => item.provider_id), ["1", "2"]);
  assert.throws(() => normalizeMastodonPublicTimeline([], { instanceDomain: "mastodon.example/path" }), /Invalid instance domain/);
  assert.equal(normalizeMastodonPublicTimeline(Array.from({ length: 45 }, (_, index) => make(String(index))), { instanceDomain: "mastodon.example", now, limit: 100 }).length, 40);
});

test("Mastodon public instance adapter rejects unsafe URLs and does not trust sensitive or boosted posts", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const base = {
    id: "1", url: "https://mastodon.example/@alice/1", visibility: "public",
    created_at: "2026-12-30T11:00:00Z", content: "<p>Public post</p>",
    account: { acct: "alice", url: "https://mastodon.example/@alice", username: "alice" },
    media_attachments: []
  };
  const result = normalizeMastodonPublicTimeline([
    { ...base, sensitive: true },
    { ...base, id: "2", url: "https://mastodon.example/@alice/2", reblog: { id: "other" } },
    { ...base, id: "3", url: "http://mastodon.example/@alice/3" },
    { ...base, id: "4", url: "https://mastodon.example/@alice/4", account: { ...base.account, url: "https://attacker.example/@alice" } },\n    { ...base, id: "5", url: "https://mastodon.example/@alice/5", account: { ...base.account, acct: "alice@remote.example" } }
  ], { instanceDomain: "mastodon.example", now });
  assert.deepEqual(result, []);
});
