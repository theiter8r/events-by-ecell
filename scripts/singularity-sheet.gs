// Paste into Extensions > Apps Script of a dedicated Google Sheet.
// Script Properties required: SHEET_SYNC_KEY and SITE_URL.
// Run setup() once, from one account.
const TAB = "Payments";
const HEADERS = [
  "Status",
  "Team",
  "Track",
  "Leader",
  "Phone",
  "UPI reference",
  "Amount (INR)",
  "Registered name",
  "Payment ID",
];
const NAME = HEADERS.indexOf("Registered name");
const STATES = ["Unpaid", "Pending", "Review", "Confirmed", "Failed"];

function setup() {
  const book = SpreadsheetApp.getActive();
  const sheet = book.getSheetByName(TAB) || book.insertSheet(TAB);
  sheet
    .getRange(1, 1, 1, HEADERS.length)
    .setValues([HEADERS])
    .setFontWeight("bold");
  sheet.setFrozenRows(1);
  const body = sheet.getRange(2, 1, sheet.getMaxRows() - 1, HEADERS.length);
  body.setNumberFormat("@");
  sheet
    .getRange(2, 1, sheet.getMaxRows() - 1, 1)
    .setDataValidation(
      SpreadsheetApp.newDataValidation()
        .requireValueInList(STATES, true)
        .setAllowInvalid(false)
        .build(),
    );
  sheet.hideColumns(NAME + 1, 2);
  sync();
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("statusEdited").forSpreadsheet(book).onEdit().create();
  ScriptApp.newTrigger("sync").timeBased().everyMinutes(5).create();
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Singularity")
    .addItem("Sync now", "sync")
    .addToUi();
}

function sync() {
  withLock(refresh);
}

function statusEdited(e) {
  const range = e.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== TAB || range.getLastRow() < 2) return;
  if (range.getColumn() !== 1) return;
  withLock(() => {
    const book = e.source;
    if (range.getNumRows() > 1 || range.getNumColumns() > 1) {
      book.toast("Change one status at a time. Restoring the saved values.");
      refresh();
      return;
    }
    const wanted = e.value;
    // Show the old status until the site accepts the change.
    range.setValue(e.oldValue || "");
    if (wanted !== "Confirmed" && wanted !== "Failed") {
      book.toast("Choose Confirmed or Failed for a payment in Review.");
      refresh();
      return;
    }
    const id = sheet.getRange(range.getRow(), HEADERS.length).getDisplayValue();
    if (!id) {
      book.toast("This team has not submitted a payment.");
      refresh();
      return;
    }
    const result = call("post", { id: id, state: wanted });
    if (result.code === 200)
      book.toast(
        wanted === "Confirmed"
          ? "Payment confirmed."
          : "Payment rejected. The spot is released.",
      );
    else if (result.code === 409)
      book.toast("Not changed. Only payments in Review can be changed.");
    else {
      book.toast("Not saved. Site error " + result.code + ". Try again.");
      return;
    }
    refresh();
  });
}

function withLock(work) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    work();
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

// Rows are updated in place and never moved, so an edit always stays with its team.
function refresh() {
  const result = call("get");
  if (result.code !== 200) throw Error("Sync failed: HTTP " + result.code);
  const sheet = SpreadsheetApp.getActive().getSheetByName(TAB);
  const width = HEADERS.length;
  const count = sheet.getLastRow() - 1;
  const current =
    count > 0 ? sheet.getRange(2, 1, count, width).getDisplayValues() : [];
  const positions = new Map();
  current.forEach((row, i) => {
    if (row[NAME]) positions.set(row[NAME], i);
  });
  let next = current.length;
  JSON.parse(result.body).rows.forEach((row) => {
    const i = positions.has(row[NAME]) ? positions.get(row[NAME]) : next++;
    if (current[i] && row.every((value, c) => value === current[i][c])) return;
    if (i + 2 > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
    // The apostrophe keeps team names and phone numbers from running as formulas.
    sheet
      .getRange(i + 2, 1, 1, width)
      .setValues([row.map((value, c) => (c && value ? "'" + value : value))]);
  });
}

function call(method, body) {
  const settings = PropertiesService.getScriptProperties();
  const key = settings.getProperty("SHEET_SYNC_KEY");
  const site = settings.getProperty("SITE_URL");
  if (!key || !/^https:\/\//.test(site || ""))
    throw Error("Set SHEET_SYNC_KEY and SITE_URL in Script Properties.");
  const options = {
    method: method,
    headers: { Authorization: "Bearer " + key.trim() },
    followRedirects: false,
    muteHttpExceptions: true,
  };
  if (body) {
    options.contentType = "application/json";
    options.payload = JSON.stringify(body);
  }
  const response = UrlFetchApp.fetch(
    site.trim().replace(/\/+$/, "") + "/api/singularity-sheet",
    options,
  );
  return { code: response.getResponseCode(), body: response.getContentText() };
}
