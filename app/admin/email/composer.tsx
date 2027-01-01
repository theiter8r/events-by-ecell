"use client";
import { useEffect, useRef, useState } from "react";
import { initial, personalize, type Contact } from "./invitation";
import { sendOne, sendTest } from "./actions";
import "./email.css";

const storage = "singularity.mail.draft.v6";
export default function Composer({
  contacts,
  sender,
  enabled,
}: {
  contacts: Contact[];
  sender: string;
  enabled: boolean;
}) {
  const [draft, setDraft] = useState(initial),
    [notice, setNotice] = useState(""),
    [search, setSearch] = useState(""),
    [excludePaid, setExcludePaid] = useState(true),
    [selected, setSelected] = useState<string[]>([]),
    [preview, setPreview] = useState(contacts.find((c) => !c.payment)),
    [busy, setBusy] = useState(false),
    [states, setStates] = useState<Record<string, string>>({});
  const stop = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storage) || "null");
      if (typeof saved?.html === "string" && typeof saved?.subject === "string")
        setDraft(saved);
    } catch {}
  }, []);
  function edit(next: typeof initial) {
    setDraft(next);
    try {
      sessionStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  async function test() {
    if (busy || !sender) return;
    setBusy(true);
    setNotice("");
    try {
      const status = await sendTest(draft);
      setNotice(
        status === "Sent"
          ? "Test sent to " + sender + "."
          : "Test not confirmed · " + status + ".",
      );
    } catch {
      setNotice("Test not confirmed. Check the inbox before retrying.");
    } finally {
      setBusy(false);
    }
  }
  const outstanding = contacts.filter((c) => !c.payment);
  const visible = (excludePaid ? outstanding : contacts).filter((c) =>
    [c.team, c.leader, c.email]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  async function send() {
    if (!enabled || busy || !selected.length || !sender) return;
    if (
      !confirm(
        "Send " +
          selected.length +
          " individual emails from " +
          sender +
          "?\n\n" +
          (excludePaid
            ? "Skip teams in review or paid."
            : "Include selected teams even if in review or paid.") +
          "\n" +
          draft.subject +
          "\n\n" +
          selected.join(", "),
      )
    )
      return;
    stop.current = false;
    setBusy(true);
    setNotice("");
    let sent = 0,
      skipped = 0,
      duplicates = 0;
    try {
      for (const team of selected) {
        if (stop.current) break;
        const status = await sendOne(team, draft, excludePaid);
        setStates((s) => ({ ...s, [team]: status }));
        if (status === "Payment skipped") skipped++;
        else if (status === "Duplicate skipped") duplicates++;
        else if (status !== "Sent") {
          setNotice(
            team +
              " · " +
              status +
              ". Sending stopped. Check Gmail before retrying.",
          );
          return;
        }
        setSelected((s) => s.filter((t) => t !== team));
        if (status === "Sent") sent++;
      }
      setNotice(
        `${sent} sent · ${skipped} in review or paid · ${duplicates} duplicates skipped` +
          (stop.current ? " · Stopped" : ""),
      );
    } catch {
      setNotice(
        "Stopped. Check Gmail and refresh delivery status before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  const rendered = preview ? personalize(draft, preview) : null;
  return (
    <main className="mailbox">
      <a href="/admin#singularity">← Singularity 2.0 reports</a>
      <div className="mailrow">
        <h1>Email finalists</h1>
        <span>
          {sender ? "Sending from " + sender : "Mailbox not connected"}
        </span>
      </div>
      <div className="mailrow summary">
        <strong>
          {contacts.length} team leaders · {selected.length} selected
        </strong>
        <span>
          {enabled ? "Individual delivery" : "Preview only · Sending locked"}
        </span>
      </div>
      <div className="mailgrid">
        <section>
          <h2>Recipients</h2>
          <label className="payment-filter">
            <input
              type="checkbox"
              checked={excludePaid}
              disabled={busy}
              onChange={(e) => {
                const checked = e.target.checked;
                setExcludePaid(checked);
                if (checked) {
                  setSelected((prev) =>
                    prev.filter((team) =>
                      outstanding.some((c) => c.team === team),
                    ),
                  );
                  if (preview?.payment) setPreview(outstanding[0]);
                } else if (!preview) setPreview(contacts[0]);
              }}
            />
            Skip teams in review or paid
          </label>
          <p>
            {excludePaid
              ? `${outstanding.length} eligible · ${contacts.length - outstanding.length} excluded`
              : "All payment statuses included"}
          </p>
          <input
            type="search"
            placeholder="Search teams, leaders or email"
            aria-label="Search recipients"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="mailrow">
            <button
              disabled={busy || !visible.length}
              onClick={() =>
                setSelected([
                  ...new Set([...selected, ...visible.map((c) => c.team)]),
                ])
              }
            >
              Select {visible.length} shown
            </button>
            <button disabled={busy} onClick={() => setSelected([])}>
              Clear all
            </button>
          </div>
          <div className="mailcontacts">
            {visible.map((c) => (
              <div
                className={preview === c ? "contact active" : "contact"}
                key={c.team}
              >
                <input
                  type="checkbox"
                  disabled={busy}
                  aria-label={"Select " + c.team}
                  checked={selected.includes(c.team)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, c.team]
                        : selected.filter((t) => t !== c.team),
                    )
                  }
                />
                <button onClick={() => setPreview(c)}>
                  <b>{c.team}</b>
                  {c.leader}
                  <small>{c.email}</small>
                  {c.payment && (
                    <small>
                      {c.payment === "Review" ? "In review" : "Paid"}
                    </small>
                  )}
                  <small>
                    {states[c.team] ||
                      (c.state ? c.state + " · " + c.subject : "")}
                  </small>
                </button>
              </div>
            ))}
            {!visible.length && <p>No matching recipients</p>}
          </div>
        </section>
        <section>
          <h2>Message</h2>
          <label>
            Subject
            <textarea
              className="mail-subject"
              rows={2}
              disabled={busy}
              maxLength={150}
              value={draft.subject}
              onChange={(e) =>
                edit({
                  ...draft,
                  subject: e.target.value.replace(/[\r\n]+/g, " "),
                })
              }
            />
          </label>
          <label>
            Custom HTML
            <textarea
              spellCheck={false}
              disabled={busy}
              maxLength={80000}
              value={draft.html}
              onChange={(e) => edit({ ...draft, html: e.target.value })}
            />
          </label>
          <p>
            Use {"{{leader}}"} and {"{{team}}"} anywhere. Use {"{{code}}"} in
            the body for each team’s private code. Codes stay hidden in
            previews.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              confirm("Replace this draft with the original invitation?") &&
              edit(initial)
            }
          >
            Restore invitation
          </button>
          <p>Draft saved in this tab. Keep it open while sending.</p>
          <button
            disabled={
              busy || !sender || !draft.subject.trim() || !draft.html.trim()
            }
            onClick={test}
          >
            Send test to {sender || "mailbox"}
          </button>
          {busy ? (
            <button onClick={() => (stop.current = true)}>
              Stop after current email
            </button>
          ) : (
            <button
              className="deliver"
              disabled={
                !enabled ||
                !sender ||
                !selected.length ||
                !draft.subject.trim() ||
                !draft.html.trim()
              }
              onClick={send}
            >
              Review & send ({selected.length})
            </button>
          )}
          <p role="status">{notice}</p>
        </section>
        <section>
          <h2>Live preview</h2>
          {preview && rendered && (
            <>
              <strong>{rendered.subject}</strong>
              <p>To {preview.email}</p>
              <iframe
                sandbox=""
                referrerPolicy="no-referrer"
                title="Personalised invitation"
                srcDoc={
                  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data: https://events.singularityhack.in; base-uri 'none'; form-action 'none'\">" +
                  rendered.html
                }
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}
