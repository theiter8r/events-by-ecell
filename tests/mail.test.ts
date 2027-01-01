import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, personalize } from "../app/admin/email/invitation";
import { draftSchema, failure, message } from "../app/admin/email/server";
import { sendOne, sendTest } from "../app/admin/email/actions";

test("private codes stay masked in previews and team HTML is escaped", () => {
  const row = { team: "Code & Conquer", leader: "<Test>" };
  const preview = personalize(initial, row);
  assert.match(preview.html, /Code &amp; Conquer/);
  assert.match(preview.html, /&lt;Test&gt;/);
  assert.match(preview.html, /••••/);
  const sent = personalize(initial, row, "0123");
  assert.match(sent.html, /0123/);
  assert.doesNotMatch(sent.html, /{{|••••/);
  const mail = message("test@example.org", sent);
  assert.equal(mail.to, "test@example.org");
  assert.equal(mail.html, sent.html);
  assert.throws(() => message("a@example.org\r\nBcc: b@example.org", sent));
  assert.equal(
    draftSchema.safeParse({ ...initial, subject: "Hi\nBcc: test" }).success,
    false,
  );
});
test("delivery lock rejects direct requests", async () => {
  delete process.env.SINGULARITY_EMAIL_SEND_ENABLED;
  assert.equal(await sendOne("Test", initial), "Locked");
  delete process.env.SMTP_PASSWORD;
  assert.equal(await sendTest(initial), "Locked");
});
test("only definite failures can be retried", () => {
  assert.equal(failure({ code: "EAUTH", responseCode: 535 }), "Rejected");
  assert.equal(failure({ code: "EMESSAGE", responseCode: 550 }), "Rejected");
  assert.equal(failure({ code: "ETIMEDOUT" }), "Check Gmail");
  assert.equal(failure(new Error("socket closed")), "Check Gmail");
});

import { demo, hostedDemo, query } from "../app/db";
import { deliverInvitation, paymentStatus } from "../app/admin/email/delivery";

test(
  "reminders skip teams entering review or confirmed after selection",
  { skip: !demo || hostedDemo },
  async () => {
    const team = "Reminder fixture";
    await query(
      "insert into singularity_teams(name,original,code_hash) values ($1,'[\"A\",\"B\"]','fixture')",
      [team],
    );
    await query(
      "insert into singularity_contacts values ($1,'fixture@example.org','unused')",
      [team],
    );
    await query(
      "insert into singularity_payments(id,team,state,amount) values ('fixture',$1,'Pending',1000)",
      [team],
    );
    for (const state of ["Pending", "Failed", "Review", "Confirmed"]) {
      await query("update singularity_payments set state=$1 where team=$2", [
        state,
        team,
      ]);
      const [row] = await query(
        `select ${paymentStatus} as payment from singularity_contacts c where team=$1`,
        [team],
      );
      const skip = state === "Review" || state === "Confirmed";
      assert.equal(row.payment, skip ? state : null);
      if (skip)
        assert.equal(await deliverInvitation(team, initial), "Payment skipped");
    }
    assert.equal(
      (await query("select team from singularity_mail where team=$1", [team]))
        .length,
      0,
    );
  },
);
