import assert from "node:assert/strict";
import test from "node:test";
import { canResume, draftKey, readDraft } from "../app/singularity-hack/draft";

const team = { original: ["A", "B"], revision: 2, response: null };
const draft = {
  revision: 2,
  saved: Date.now(),
  fields: {
    step: 2,
    names: ["A", "C"],
    size: 2,
    teamName: "New",
    email: "a@b.test",
    phone: "9000000000",
    track: "FinTech",
    renaming: false,
  },
};
function stored(value: string) {
  const rows = new Map([["draft", value]]);
  const storage = {
    getItem: (key: string) => rows.get(key) ?? null,
    removeItem: (key: string) => rows.delete(key),
  };
  return readDraft("draft", storage);
}
test("unsaved roster resumes only for the current unlocked revision and size", () => {
  const saved = stored(JSON.stringify(draft));
  assert.deepEqual(saved, draft);
  assert.ok(canResume(team, saved));
  assert.ok(
    !canResume(
      { ...team, original: ["A", "B", "C"] },
      stored(
        JSON.stringify({
          ...draft,
          fields: { ...draft.fields, names: ["A", "B", "C"] },
        }),
      ),
    ),
  );
  assert.ok(!canResume({ ...team, revision: 3 }, saved));
  assert.ok(!canResume({ ...team, original: ["A", "B", "C"] }, saved));
  for (const status of ["Pending", "Review", "Confirmed"])
    assert.ok(!canResume({ ...team, status }, saved));
  assert.notEqual(draftKey(false, "A"), draftKey(false, "B"));
  assert.notEqual(draftKey(false, "Demo Team"), draftKey(true, "Demo Team"));
});
test("expired or invalid drafts never prevent opening a team", () => {
  assert.equal(stored("invalid"), undefined);
  assert.equal(
    stored(JSON.stringify({ ...draft, saved: Date.now() - 86400001 })),
    undefined,
  );
  assert.equal(
    stored(JSON.stringify({ ...draft, fields: { step: 7 } })),
    undefined,
  );
});

test("three and four member demos keep separate drafts", () => {
  assert.notEqual(draftKey(true, "Demo Trio"), draftKey(true, "Demo Team"));
});
