import test from "node:test";
import assert from "node:assert/strict";
import { stepsFor } from "../app/registration";
import { sound } from "../app/effects";
import { demo, query } from "../app/db";
import { applyVerification } from "../app/payu";
test("step grouping supports long registrations", () => {
  const fields = Array.from({ length: 120 }, (_, i) => ({
    kind: "Text" as const,
    label: String(i),
    options: "",
    required: true,
    newStep: true,
  }));
  fields[50].newStep = false;
  const steps = stepsFor(fields);
  assert.equal(steps.length, 120);
  assert.deepEqual(steps.flat(), fields);
});
test("synthesized chimes rise with progress and end with a longer effect", (t) => {
  t.after(() => {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "AudioContext");
  });
  const frequencies: number[] = [];
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  class Audio {
    currentTime = 0;
    state = "running";
    createGain() {
      return { gain: param, connect() {} };
    }
    createOscillator() {
      return {
        connect(node: unknown) {
          return node;
        },
        start() {},
        stop() {},
        frequency: {
          ...param,
          exponentialRampToValueAtTime(v: number) {
            frequencies.push(v);
          },
        },
      };
    }
  }
  Object.assign(globalThis, {
    window: { AudioContext: Audio },
    AudioContext: Audio,
  });
  for (let i = 0; i < 100; i++) {
    frequencies.length = 0;
    assert.equal(sound(i, 100), true);
    assert.equal(frequencies.length, 6);
    assert.equal(frequencies[3], frequencies[1] * 3.76);
    assert.equal(frequencies[4], frequencies[1] * 5.39);
    assert.equal(frequencies[1], 310 * 2 ** ((1.46 * i) / 100));
  }
  frequencies.length = 0;
  sound(1, 1, true);
  assert.equal(frequencies.length, 7);
});
test("PayU verification is idempotent and refuses incorrect totals or transactions", async () => {
  assert.ok(demo, "Tests require the temporary database");
  for (const id of ["one", "two", "three", "four"]) {
    await query(
      "insert into orders(id,event_id,email,attendee,phone,answers,amount,state) values ($1,'0',$2,'Test','','{}',650,'Pending')",
      [id, id + "@example.test"],
    );
  }
  const detail = {
    status: "success",
    unmappedstatus: "captured",
    amt: "650.00",
    txnid: "one",
    mihpayid: "123",
  };
  await applyVerification("one", detail);
  await applyVerification("one", detail);
  await applyVerification("two", {
    ...detail,
    txnid: "two",
    amt: "10",
    mihpayid: "124",
  });
  await applyVerification("three", detail);
  await applyVerification("four", {
    ...detail,
    txnid: "four",
    status: "failure",
  });
  const orders = await query(
    "select state from orders where id in ('one','two','three','four') order by id",
  );
  assert.deepEqual(
    orders.map((o) => o.state),
    ["Failed", "Confirmed", "Pending", "Review"],
  );
  assert.equal(
    (
      await query(
        "select id from tickets where order_id in ('one','two','three','four')",
      )
    ).length,
    1,
  );
});
