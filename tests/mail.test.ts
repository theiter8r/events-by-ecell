import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, personalize } from "../app/admin/email/invitation";
import { draftSchema, message } from "../app/admin/email/server";
import { sendOne } from "../app/admin/email/actions";

test("private codes stay masked in previews and team HTML is escaped", () => {
  const row = { team: "Code & Conquer", leader: "<Test>" };
  const preview = personalize(initial, row);
  assert.match(preview.html, /Code &amp; Conquer/);
  assert.match(preview.html, /&lt;Test&gt;/);
  assert.match(preview.html, /••••/);
  const sent = personalize(initial, row, "0123");
  assert.match(sent.html, /0123/);
  assert.doesNotMatch(sent.html, /{{|••••/);
  const mime = Buffer.from(
    message("test@example.org", sent),
    "base64url",
  ).toString();
  assert.equal(
    Buffer.from(mime.split("\r\n\r\n")[1], "base64").toString(),
    sent.html,
  );
  assert.throws(() => message("a@example.org\r\nBcc: b@example.org", sent));
  assert.equal(
    draftSchema.safeParse({ ...initial, subject: "Hi\nBcc: test" }).success,
    false,
  );
});
test("delivery lock rejects direct requests", async () => {
  delete process.env.SINGULARITY_EMAIL_SEND_ENABLED;
  assert.equal(await sendOne("Test", initial, "fake"), "Locked");
});
