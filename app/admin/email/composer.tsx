"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { initial, personalize, type Contact } from "./invitation";
import { sendOne } from "./actions";
import "./email.css";

type GoogleWindow = Window & {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: {
            access_token?: string;
            expires_in: number;
            scope: string;
          }) => void;
          error_callback: () => void;
        }) => { requestAccessToken: () => void };
      };
    };
  };
};
const scope = "https://www.googleapis.com/auth/gmail.send";
const storage = "singularity.mail.draft.v1";
export default function Composer({
  contacts,
  clientId,
  enabled,
}: {
  contacts: Contact[];
  clientId: string;
  enabled: boolean;
}) {
  const [draft, setDraft] = useState(initial),
    [ready, setReady] = useState(false),
    [sender, setSender] = useState(""),
    [notice, setNotice] = useState(""),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [preview, setPreview] = useState(contacts[0]),
    [busy, setBusy] = useState(false),
    [states, setStates] = useState<Record<string, string>>({});
  const auth = useRef({ token: "", expires: 0 }),
    stop = useRef(false);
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
  function disconnect() {
    auth.current = { token: "", expires: 0 };
    setSender("");
  }
  function connect() {
    const google = (window as GoogleWindow).google;
    if (!google) return;
    setNotice("");
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: scope + " https://www.googleapis.com/auth/userinfo.email",
        error_callback: () =>
          setNotice(
            "Google connection cancelled. Allow pop-ups and try again.",
          ),
        callback: async (r) => {
          if (!r.access_token || !r.scope?.split(" ").includes(scope))
            return setNotice("Allow Gmail sending access to connect.");
          try {
            const info = await fetch(
              "https://www.googleapis.com/oauth2/v3/userinfo",
              { headers: { Authorization: "Bearer " + r.access_token } },
            );
            const profile = await info.json();
            if (!info.ok || !profile.email) throw Error();
            auth.current = {
              token: r.access_token,
              expires: Date.now() + Number(r.expires_in) * 1000 - 30000,
            };
            setSender(profile.email);
          } catch {
            setNotice(
              "Could not verify the Google account. Reconnect to try again.",
            );
          }
        },
      })
      .requestAccessToken();
  }
  const visible = contacts.filter((c) =>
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
          draft.subject +
          "\n\n" +
          selected.join(", "),
      )
    )
      return;
    stop.current = false;
    setBusy(true);
    setNotice("");
    let sent = 0;
    try {
      for (const team of selected) {
        if (stop.current) break;
        if (Date.now() >= auth.current.expires) {
          disconnect();
          setNotice("Reconnect Google to continue.");
          return;
        }
        const status = await sendOne(team, draft, auth.current.token);
        setStates((s) => ({ ...s, [team]: status }));
        if (status !== "Sent" && status !== "Duplicate skipped") {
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
        sent +
          " sent. " +
          (stop.current ? "Stopped." : "Duplicates skipped automatically."),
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
      {clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          onReady={() => setReady(true)}
          onError={() => setNotice("Google sign-in could not load.")}
        />
      )}
      <a href="/admin#singularity">← Singularity Hack reports</a>
      <div className="mailrow">
        <h1>Email finalists</h1>
        <button
          disabled={busy || !ready}
          onClick={sender ? disconnect : connect}
        >
          {sender
            ? "Disconnect " + sender
            : clientId
              ? "Connect Google"
              : "Google client ID required"}
        </button>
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
          <input
            type="search"
            placeholder="Search teams, leaders or email"
            aria-label="Search recipients"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="mailrow">
            <button
              disabled={busy}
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
          {rendered && (
            <>
              <strong>{rendered.subject}</strong>
              <p>To {preview.email}</p>
              <iframe
                sandbox=""
                referrerPolicy="no-referrer"
                title="Personalised invitation"
                srcDoc={
                  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">" +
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
