import test from "node:test";
import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import {
  choose,
  validate,
  tracks,
  trackLabel,
  paymentWindow,
  paymentClose,
  paymentClosed,
} from "../app/singularity-hack/rules";
import { openTeam, saveTeam } from "../app/singularity-hack/actions";
import { demo, hostedDemo, query } from "../app/db";
const entry = {
  members: ["Asha", "Sid"],
  phone: "9876543210",
  email: "test@example.com",
  track: tracks[0],
};
test("Roster limits include the leader and ignore case and extra spaces for duplicates", () => {
  for (const cap of [2, 3, 4])
    for (let n = 1; n <= 5; n++) {
      const members = ["Ali", "Bob", "Chris", "Dev", "Eve"].slice(0, n);
      assert.equal(!!validate({ ...entry, members }, cap), n === cap);
    }
  assert.equal(
    validate({ ...entry, members: ["Asha", " asha "] }, 2),
    undefined,
  );
  assert.deepEqual(choose(entry.members, 1, "Asha"), ["Sid", "Asha"]);
  assert.deepEqual(choose(entry.members, 1, "Bob"), ["Asha", "Bob"]);
});
test(
  "Team credentials, original ceiling, version control and repeat swaps",
  { skip: !demo || hostedDemo },
  async () => {
    const code = "4827";
    const name = "Test roster";
    await query(
      "insert into singularity_teams(name,original,code_hash) values ($1,$2,$3)",
      [
        name,
        JSON.stringify(entry.members),
        scryptSync(code, name, 32).toString("hex"),
      ],
    );
    assert.equal(await openTeam(name, "0".repeat(20)), null);
    assert.ok(
      await saveTeam(name, code, 0, {
        ...entry,
        members: [...entry.members, "Eve"],
      }),
    );
    assert.equal(await saveTeam(name, code, 0, entry), "");
    assert.deepEqual((await openTeam(name, code))?.response, entry);
    assert.ok(await saveTeam(name, code, 0, entry));
    assert.equal(
      await saveTeam(name, code, 1, { ...entry, members: ["Sid", "Eve"] }),
      "",
    );
    const saved = await openTeam(name, code);
    for (const wrong of [
      "abc1",
      "482",
      "48270",
      "0000",
      "1111",
      "2222",
      "3333",
      "4444",
    ])
      assert.equal(await openTeam(name, wrong), null);
    assert.equal(await openTeam(name, code), null);
    await query(
      "update singularity_teams set retry_after=now()-interval '1 minute' where name=$1",
      [name],
    );
    assert.ok(await openTeam(name, code));
    assert.deepEqual(saved?.original, entry.members);
    assert.deepEqual(saved?.response?.members, ["Sid", "Eve"]);
  },
);

test(
  "Manual checkout enforces 20 places and locks roster",
  { skip: !demo || hostedDemo },
  async (t) => {
    t.mock.method(paymentWindow, "endsAt", () => Date.now() + 3600000);
    const { payTeam, submitReference } =
      await import("../app/singularity-hack/actions");
    const track = tracks[2];
    for (let i = 0; i < 21; i++) {
      const name = "Capacity test " + i;
      await query(
        "insert into singularity_teams(name,original,code_hash,response) values($1,$2::jsonb,$3,$4::jsonb)",
        [
          name,
          JSON.stringify(entry.members),
          scryptSync("4827", name, 32).toString("hex"),
          JSON.stringify({ ...entry, track }),
        ],
      );
      assert.equal(!!(await payTeam(name, "4827", 0)), i < 20);
    }
    assert.match(await saveTeam("Capacity test 0", "4827", 0, entry), /locked/);
    assert.equal(
      await submitReference("Capacity test 0", "4827", "123456789012"),
      "",
    );
    assert.notEqual(
      await submitReference("Capacity test 1", "4827", "123456789012"),
      "",
    );
  },
);

test(
  "legacy PayU teams and manual reservations expose distinct payment methods",
  { skip: !demo || hostedDemo },
  async (t) => {
    t.mock.method(paymentWindow, "endsAt", () => Date.now() + 3600000);
    const name = "Payment method test";
    const code = "4827";
    await query(
      "insert into singularity_teams(name,original,code_hash,response) values($1,$2::jsonb,$3,$4::jsonb)",
      [
        name,
        JSON.stringify(entry.members),
        scryptSync(code, name, 32).toString("hex"),
        JSON.stringify(entry),
      ],
    );
    await query(
      "insert into singularity_payments(id,team,track,amount) values('legacy-method-test',$1,$2,1000)",
      [name, entry.track],
    );
    const legacy = await openTeam(name, code);
    assert.equal(legacy?.status, "Pending");
    assert.equal(legacy?.method, null);
    await query(
      "update singularity_payments set state='Failed' where team=$1",
      [name],
    );
    const { payTeam, refreshTeam } =
      await import("../app/singularity-hack/actions");
    assert.ok(await payTeam(name, code, 0));
    assert.equal((await refreshTeam(name, code))?.method, "manual");
  },
);

test(
  "team renaming preserves the registered login, locked roster and payment",
  { skip: !demo || hostedDemo },
  async () => {
    const { renameTeam } = await import("../app/singularity-hack/actions");
    const code = "5912";
    const name = "Rename test";
    const other = "Another registered team";
    for (const team of [name, other]) {
      await query(
        "insert into singularity_teams(name,original,code_hash) values($1,$2::jsonb,$3)",
        [
          team,
          JSON.stringify(entry.members),
          scryptSync(code, team, 32).toString("hex"),
        ],
      );
    }
    assert.equal(
      await saveTeam(name, code, 0, { ...entry, teamName: "  New   Name " }),
      "",
    );
    assert.equal((await openTeam(name, code))?.response?.teamName, "New Name");
    assert.match(
      await saveTeam(other, code, 0, { ...entry, teamName: "NEW NAME" }),
      /taken/,
    );
    await query(
      "insert into singularity_payments(id,team,track,amount,state,method) values('rename-test',$1,$2,1000,'Confirmed','manual')",
      [name, entry.track],
    );
    assert.ok(await renameTeam(name, "0000", 1, "Wrong code"));
    assert.ok(await renameTeam(name, code, 0, "Stale"));
    assert.ok(await renameTeam(name, code, 1, "  "));
    assert.match(await renameTeam(name, code, 1, other.toLowerCase()), /taken/);
    assert.equal(await renameTeam(name, code, 1, "Final Name"), "");
    const saved = await openTeam(name, code);
    assert.deepEqual(saved?.response, { ...entry, teamName: "Final Name" });
    assert.equal(saved?.status, "Confirmed");
    assert.match(await saveTeam(name, code, 2, entry), /locked/);
    assert.equal(await renameTeam(name, code, 2, name), "");
    assert.equal((await openTeam(name, code))?.response?.teamName, name);
  },
);

test("the hardware track shows its new name and keeps its stored value", () => {
  assert.deepEqual(tracks.map(trackLabel), [
    "AI Hardware Track",
    "Health & Emergency Services",
    "FinTech",
    "Environmental",
  ]);
  assert.ok(validate({ ...entry, track: "Cyberwave AI Hardware Track" }, 2));
});

test("the entire final minute of 2 January IST is open and holds end at midnight", () => {
  assert.equal(paymentClose, Date.parse("2027-01-02T18:30:00Z"));
  assert.equal(paymentClosed(paymentClose - 1), false);
  assert.equal(paymentClosed(paymentClose), true);
});

test(
  "three-member teams must keep three and cannot pay or submit late",
  { skip: !demo || hostedDemo },
  async (t) => {
    const { payTeam, submitReference } =
      await import("../app/singularity-hack/actions");
    let deadline = Date.now() + 60000;
    t.mock.method(paymentWindow, "endsAt", () => deadline);
    const name = "Fixed trio",
      code = "4242",
      members = [...entry.members, "Tara"];
    await query(
      "insert into singularity_teams(name,original,code_hash,response) values($1,$2::jsonb,$3,$4::jsonb)",
      [
        name,
        JSON.stringify(members),
        scryptSync(code, name, 32).toString("hex"),
        JSON.stringify(entry),
      ],
    );
    assert.ok(await saveTeam(name, code, 0, entry));
    assert.ok(
      await saveTeam(name, code, 0, { ...entry, members: [...members, "Bo"] }),
    );
    assert.equal(await payTeam(name, code, 0), null);
    assert.equal(
      await saveTeam(name, code, 0, {
        ...entry,
        members: ["Tara", "Sid", "Riya"],
      }),
      "",
    );
    deadline = Date.now() - 1;
    assert.equal(await payTeam(name, code, 1), null);
    deadline = Date.now() + 60000;
    const payment = await payTeam(name, code, 1);
    assert.ok(payment);
    const [row] = await query(
      "select extract(epoch from expires_at-created)::float8 as seconds from singularity_payments where team=$1",
      [name],
    );
    assert.ok(row.seconds > 0 && row.seconds <= 60);
    assert.equal(payment.expires, deadline);
    for (const ref of ["", "12345678901", "1234567890123", "12345678901X"])
      assert.match(await submitReference(name, code, ref), /12-digit/);
    deadline = Date.now() - 1;
    assert.match(await submitReference(name, code, "112233445566"), /deadline/);
    assert.equal((await openTeam(name, code))?.status, "Pending");
  },
);
