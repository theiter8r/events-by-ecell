import test from "node:test";
import assert from "node:assert/strict";
import { report } from "../app/report.ts";
const data = {
  today: "2026-12-31",
  events: [
    { id: "1", club: "A" },
    { id: "2", club: "B" },
  ],
  tickets: [
    { event_id: "1", issued: "2026-12-24", amount: 500, status: "Valid" },
    { event_id: "1", issued: "2026-12-25", amount: 250, status: "Checked in" },
    { event_id: "1", issued: "2026-12-31", amount: 300, status: "Refunded" },
    { event_id: "1", issued: "2026-12-31", amount: 0, status: "Valid" },
    { event_id: "2", issued: "2026-12-31", amount: 100, status: "Valid" },
  ],
};
test("seven inclusive days, refunds and free tickets", () => {
  const r = report(data, { days: 7 });
  assert.equal(r.total, 350);
  assert.equal(r.checked, 1);
  assert.equal(r.valid.length, 3);
  assert.equal(r.tickets.length, 4);
  assert.equal(
    r.series.reduce((a, b) => a + b.revenue, 0),
    r.total,
  );
  assert.equal(r.rows[0].booked, 3);
});
test("club and event scope", () => {
  assert.equal(report(data, { club: "A", days: 7 }).total, 250);
  assert.equal(report(data, { event: "2", days: 30 }).total, 100);
  assert.equal(
    report(data, { club: "B", event: "1", days: 30 }).rows.length,
    0,
  );
});
test("confirmed team fees count by verification date without adding tickets", () => {
  const mixed = {
    ...data,
    events: [
      ...data.events,
      {
        id: "singularity-hack",
        club: "E-Cell",
        receipts: [
          { date: "2026-12-24", amount: 1000 },
          { date: data.today, amount: 1000 },
        ],
      },
    ],
  };
  const r = report(mixed, { days: 7 });
  assert.equal(r.total, 1350);
  assert.equal(r.series.at(-1).revenue, 1100);
  assert.equal(r.valid.length, 3);
  assert.equal(r.rows.at(-1).sold, 0);
  assert.equal(report(mixed, { days: 7, club: "E-Cell" }).total, 1000);
  assert.equal(
    report(mixed, { days: 30, event: "singularity-hack" }).total,
    2000,
  );
  assert.equal(report(mixed, { days: 7, club: "A" }).total, 250);
});
