import test from "node:test";
import assert from "node:assert/strict";
import { buildActor } from "../src/index.js";

test("ActivityPub actor identity is Testagram-owned and independent of Blogger destinations", () => {
  const first = buildActor({
    origin: "https://testagram.site",
    username: "creator_one",
    displayName: "Creator One",
    publicKeyPem: "-----BEGIN PUBLIC KEY-----\\nfixture\\n-----END PUBLIC KEY-----"
  });
  const renamed = buildActor({
    origin: "https://testagram.site",
    username: "creator_one",
    displayName: "Creator One Updated",
    publicKeyPem: "-----BEGIN PUBLIC KEY-----\\nfixture\\n-----END PUBLIC KEY-----"
  });

  assert.equal(first.id, "https://testagram.site/@creator_one");
  assert.equal(renamed.id, first.id);
  assert.equal(first.preferredUsername, "creator_one");
  assert.equal(first.inbox, "https://testagram.site/@creator_one/inbox");
  assert.equal(first.outbox, "https://testagram.site/@creator_one/outbox");
  assert.equal(Object.hasOwn(first, "blogId"), false);
  assert.equal(Object.hasOwn(first, "bloggerId"), false);
});
