import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { GET, POST } from "../app/api/singularity-sheet/route";
import { demo, hostedDemo, query } from "../app/db";

const key = "k".repeat(64);
const url = "http://localhost/api/singularity-sheet";
const headers = { authorization: "Bearer " + key };
const post = (body: unknown, auth = headers) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: auth,
      body: JSON.stringify(body),
    }),
  );

test("sheet sync rejects missing, short and wrong keys", async () => {
  delete process.env.SHEET_SYNC_KEY;
  assert.equal((await GET(new Request(url, { headers }))).status, 403);
  process.env.SHEET_SYNC_KEY = "short";
  const short = { authorization: "Bearer short" };
  assert.equal((await GET(new Request(url, { headers: short }))).status, 403);
  process.env.SHEET_SYNC_KEY = key;
  assert.equal((await GET(new Request(url))).status, 403);
  assert.equal(
    (await post({ id: "x", state: "Confirmed" }, short)).status,
    403,
  );
});

test(
  "sheet decides only submitted manual payments, once",
  { skip: !demo || hostedDemo },
  async () => {
    process.env.SHEET_SYNC_KEY = key;
    const team = "Sheet fixture";
    const id = "sheet-payment";
    await query(
      "insert into singularity_teams(name,original,code_hash) values ($1,'[\"A\",\"B\"]','sheet-fixture')",
      [team],
    );
    const row = async () =>
      (await (await GET(new Request(url, { headers }))).json()).rows.find(
        (r: string[]) => r[7] === team,
      );
    assert.equal((await row())[0], "Unpaid");
    await query(
      "insert into singularity_payments(id,team,state,amount,method,expires_at) values ($1,$2,'Pending',1000,'manual',now()+interval '15 minutes')",
      [id, team],
    );
    assert.equal((await post({ id, state: "Confirmed" })).status, 409);
    await query(
      "update singularity_payments set state='Review',payment_id='012345678901' where id=$1",
      [id],
    );
    const review = await row();
    assert.deepEqual(
      [review[0], review[5], review[6], review[8]],
      ["Review", "012345678901", "1000", id],
    );
    assert.equal((await post({ id, state: "Unpaid" })).status, 400);
    assert.equal((await post(null)).status, 400);
    assert.equal((await post({ id, state: "Confirmed" })).status, 200);
    assert.equal((await row())[0], "Confirmed");
    assert.equal((await post({ id, state: "Failed" })).status, 409);
    const [saved] = await query(
      "select state,reviewed_by,reviewed_at from singularity_payments where id=$1",
      [id],
    );
    assert.equal(saved.state, "Confirmed");
    assert.equal(saved.reviewed_by, "Google Sheet");
    assert.ok(saved.reviewed_at);
  },
);

// Runs the Apps Script against a minimal in-memory sheet.
function script(cells: string[][], respond: (body?: any) => [number, unknown]) {
  const calls: any[] = [];
  const toasts: string[] = [];
  const range = (row: number, col: number, rows = 1, cols = 1): any => ({
    getSheet: () => sheet,
    getRow: () => row,
    getColumn: () => col,
    getLastRow: () => row + rows - 1,
    getNumRows: () => rows,
    getNumColumns: () => cols,
    getDisplayValue: () => cells[row - 1][col - 1],
    getDisplayValues: () =>
      cells
        .slice(row - 1, row - 1 + rows)
        .map((r) => r.slice(col - 1, col - 1 + cols)),
    setValue: (v: string) => (cells[row - 1][col - 1] = v),
    setValues: (v: string[][]) =>
      v.forEach(
        (r, i) => (cells[row - 1 + i] = r.map((x) => x.replace(/^'/, ""))),
      ),
  });
  const sheet = {
    getName: () => "Payments",
    getRange: range,
    getLastRow: () => cells.length,
    getMaxRows: () => 1000,
  };
  const context: any = vm.createContext({
    SpreadsheetApp: {
      getActive: () => ({ getSheetByName: () => sheet }),
      flush() {},
    },
    LockService: {
      getDocumentLock: () => ({ waitLock() {}, releaseLock() {} }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (n: string) =>
          n === "SITE_URL" ? "https://example.test/" : key,
      }),
    },
    UrlFetchApp: {
      fetch: (_: string, o: any) => {
        const body = o.payload && JSON.parse(o.payload);
        if (body) calls.push(body);
        const [code, data] = respond(body);
        return {
          getResponseCode: () => code,
          getContentText: () => JSON.stringify(data),
        };
      },
    },
  });
  vm.runInContext(readFileSync("scripts/singularity-sheet.gs", "utf8"), context);
  return {
    calls,
    toasts,
    sync: () => context.sync(),
    edit: (row: number, value: string, rows = 1) => {
      const oldValue = cells[row - 1][0];
      cells[row - 1][0] = value;
      context.statusEdited({
        range: range(row, 1, rows),
        value: rows === 1 ? value : undefined,
        oldValue,
        source: { toast: (m: string) => toasts.push(m) },
      });
    },
  };
}
const line = (name: string, state: string, id = "") => [
  state, name, "", "", "", "", "", name, id,
];

test("sheet script keeps row order and sends the edited team's payment", () => {
  const cells = [
    Array(9).fill("h"),
    line("B", "Review", "pay-b"),
    line("A", "Unpaid"),
  ];
  let b = "Review";
  const s = script(cells, (body) => {
    if (body) b = body.state;
    return [
      200,
      { rows: [line("A", "Unpaid"), line("B", b, "pay-b"), line("C", "Unpaid")] },
    ];
  });
  s.sync();
  assert.deepEqual(cells.slice(1).map((r) => r[7]), ["B", "A", "C"]);
  s.edit(2, "Confirmed");
  assert.equal(JSON.stringify(s.calls), '[{"id":"pay-b","state":"Confirmed"}]');
  assert.equal(cells[1][0], "Confirmed");
  s.edit(3, "Confirmed");
  s.edit(2, "Confirmed", 2);
  assert.equal(s.calls.length, 1);
  assert.equal(cells[2][0], "Unpaid");
});

test("sheet script restores the status when the site fails", () => {
  const cells = [Array(9).fill("h"), line("B", "Review", "pay-b")];
  const s = script(cells, () => [500, {}]);
  s.edit(2, "Confirmed");
  assert.equal(cells[1][0], "Review");
  assert.match(s.toasts[0], /Not saved/);
});
