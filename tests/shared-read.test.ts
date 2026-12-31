import test from "node:test";
import assert from "node:assert/strict";
import { sharedRead } from "../app/shared-read";

test("concurrent public reads share one request and refresh after expiry", async () => {
  let calls = 0;
  const read = sharedRead(0, async () => ++calls);
  const results = await Promise.all(Array.from({ length: 1000 }, read));
  assert.ok(results.every((value) => value === 1));
  assert.equal(await read(), 2);
});

test("a failed public read is retried and successful data is reused", async () => {
  let calls = 0;
  const read = sharedRead(5000, async () => {
    if (++calls === 1) throw Error("offline");
    return calls;
  });
  await assert.rejects(read(), /offline/);
  assert.equal(await read(), 2);
  assert.equal(await read(), 2);
});
