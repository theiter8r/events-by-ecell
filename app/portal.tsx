"use client";
import { Poster, Cards } from "./event-cards";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Ticket,
  MapPin,
  CalendarDays,
  Plus,
  ScanLine,
  X,
  Printer,
  MoveUp,
  Download,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Registration, Confirmation, stepsFor } from "./registration";
import { act } from "./actions";
import {
  fmt,
  price,
  type Site,
  type Show,
  type Question,
  type Booking,
} from "./models";
import Link from "next/link";
import { Discover, phase } from "./discover";

type Run = (
  a: string,
  p: Record<string, unknown>,
  to?: string,
) => Promise<void>;
function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
}
export default function Portal({
  review,
  data,
  path,
  next = "/",
}: {
  data: Site;
  review?: React.ReactNode;
  path: string[];
  next?: string;
}) {
  const [page, id] = path;
  const { user, clubs, events, bookings } = data;
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [useLink, setUseLink] = useState(false);
  const selected = events.find((e) => e.id === id);
  const active = events.filter(
    (e) => e.published && phase(e, data.now) === "Upcoming",
  );
  const managed = clubs.filter(
    (c) => user.admin || user.clubs.includes(c.name),
  );
  const run: Run = async (action, p, to) => {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await act(action, p);
      if (res.error) {
        setNotice(res.error);
        return;
      }
      if (res.order) {
        try {
          sessionStorage.setItem("ec-order", res.order);
        } catch {}
      }
      if (res.payment) {
        const form = document.createElement("form");
        form.method = "POST";
        form.action = res.payment.url;
        for (const [name, value] of Object.entries(res.payment.fields)) {
          const field = document.createElement("input");
          field.name = name;
          field.value = value;
          field.type = "hidden";
          form.appendChild(field);
        }
        document.body.appendChild(form);
        form.submit();
        return;
      }
      if (action === "login" && res.message) {
        setSent(true);
        setNotice(res.message);
        return;
      }
      if (res.message) sessionStorage.setItem("notice", res.message);
      const dest = res.to || to;
      if (!dest || (dest.startsWith("/manage#") && page === "manage")) {
        if (dest) history.replaceState(null, "", dest);
        location.reload();
      } else location.assign(dest);
    } catch {
      setNotice("Connection interrupted. Check your account before retrying.");
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    setNotice(
      new URLSearchParams(location.search).has("expired")
        ? "This link expired or was opened in a different browser. Request a new link."
        : sessionStorage.getItem("notice") || "",
    );
    sessionStorage.removeItem("notice");
  }, []);
  const org = clubs.find((c) => c.name === id);
  const booking = bookings.find(
    (b) =>
      b.event_id === id && ["Confirmed", "Pending", "Review"].includes(b.state),
  );
  return (
    <div className="portal">
      <main className="shell" key={path.join("/")}>
        {page === "events" && !id && (
          <Discover data={data} render={(list) => <Cards events={list} />} />
        )}
        {page === "clubs" && !id && (
          <>
            <h1>Clubs</h1>
            <div className="cards">
              {clubs.map((c, i) => (
                <Link
                  key={c.name}
                  className="panel"
                  href={"/clubs/" + encodeURIComponent(c.name)}
                >
                  <div
                    className="swatch"
                    style={{
                      backgroundImage: "url(/cover" + (i % 4) + ".webp)",
                    }}
                  />
                  <h2>{c.name} ↗</h2>
                  <p>{c.description}</p>
                  <small>
                    {active.filter((e) => e.club === c.name).length} upcoming
                    events
                  </small>
                </Link>
              ))}
            </div>
          </>
        )}
        {page === "clubs" &&
          id &&
          (org ? (
            <>
              <h1>{org.name}</h1>
              <p>{org.description}</p>
              <Cards events={active.filter((e) => e.club === org.name)} />
            </>
          ) : (
            <p>Club unavailable.</p>
          ))}
        {page === "events" &&
          id &&
          (selected ? (
            <div className="split">
              <div>
                <Link className="back" href="/events">
                  <ArrowLeft />
                  All events
                </Link>
                <Poster show={selected} />
                <h1>{selected.name}</h1>
                <Link
                  className="club-link"
                  href={"/clubs/" + encodeURIComponent(selected.club)}
                >
                  {selected.club} ↗
                </Link>
                <p>{selected.description}</p>
              </div>
              <div className="panel stack">
                <h2>{price(selected.price)}</h2>
                <div>
                  <CalendarDays />
                  {fmt(selected.date)} · {selected.starts} IST
                </div>
                <div>
                  <MapPin />
                  {selected.venue}
                </div>
                <small>{selected.remaining} seats available</small>
                {data.readOnly ? (
                  <p>Registration is disabled in the public demo.</p>
                ) : booking ? (
                  <Link className="pill accent" href="/tickets">
                    View registration <Ticket />
                  </Link>
                ) : !selected.published ||
                  selected.remaining <= 0 ||
                  phase(selected, data.now) !== "Upcoming" ? (
                  <p>Registration closed</p>
                ) : !user.email ? (
                  <Link
                    className="pill accent"
                    href={"/login?next=/events/" + id}
                  >
                    Sign in to register <ArrowRight />
                  </Link>
                ) : (
                  <Registration
                    event={selected}
                    data={data}
                    busy={busy}
                    submit={(p) => run("book", p)}
                  />
                )}
              </div>
            </div>
          ) : (
            <p>Event unavailable.</p>
          ))}
        {page === "login" && (
          <div className="panel login stack">
            <h2>{user.demo ? "Choose a demo account" : "Sign in to E-Cell"}</h2>
            {user.demo ? (
              <>
                <p>
                  {data.readOnly
                    ? "Explore sample accounts. Bookings, payments and changes are disabled."
                    : "Explore with sample data. These accounts share a temporary local workspace."}
                </p>
                {["guest", "manager", "admin"].map((role, i) => (
                  <button
                    className="pill"
                    key={role}
                    onClick={() =>
                      run(
                        "login",
                        { role },
                        role === "admin"
                          ? "/admin"
                          : role === "manager"
                            ? "/manage"
                            : next === "/manage" || next === "/admin"
                              ? "/"
                              : next,
                      )
                    }
                  >
                    {["Attendee", "Club manager", "Central admin"][i]}{" "}
                    <ArrowRight />
                  </button>
                ))}
              </>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => run("login", { ...values(e), next }, next)}
              >
                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    required
                    readOnly={sent}
                  />
                </label>
                {!useLink && (
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      required
                      maxLength={1024}
                    />
                  </label>
                )}
                {sent ? (
                  <p>
                    Open the sign-in link from your inbox in this browser to
                    continue.
                  </p>
                ) : (
                  <button className="pill accent" disabled={busy}>
                    {useLink
                      ? busy
                        ? "Sending…"
                        : "Email me a sign-in link"
                      : busy
                        ? "Signing in…"
                        : "Sign in"}
                  </button>
                )}
                <button
                  type="button"
                  className="pill"
                  disabled={busy}
                  onClick={() => {
                    setSent(false);
                    setNotice("");
                    setUseLink(!useLink);
                  }}
                >
                  {useLink ? "Use a password" : "Use an email sign-in link"}
                </button>
                {sent && (
                  <button type="button" onClick={() => setSent(false)}>
                    Change email or resend
                  </button>
                )}
              </form>
            )}
          </div>
        )}
        {page === "tickets" && (
          <>
            <div className="row listing">
              <h1>My tickets</h1>
              <button className="pill" onClick={() => window.print()}>
                <Printer />
                Print
              </button>
            </div>
            <Confirmation bookings={bookings} />
            {!bookings.length && (
              <Link href="/events">No tickets yet. Browse events ↗</Link>
            )}
            {bookings.map((b) => {
              const e = events.find((e) => e.id === b.event_id)!;
              return (
                <section key={b.id} className="panel pass row">
                  <div>
                    <small>
                      {user.demo ? "DEMO · " : ""}
                      {b.status || b.state} · {price(b.amount)}
                    </small>
                    <h2>{e.name}</h2>
                    <p>
                      {fmt(e.date)} · {e.starts} IST · {e.venue}
                    </p>
                    <div>{b.attendee}</div>
                    <small>{b.ticket || b.id}</small>
                    {b.state === "Review" && (
                      <p>
                        Contact the organiser with your order ID for payment
                        review.
                      </p>
                    )}
                    {["Pending", "Expired", "Failed"].includes(b.state) && (
                      <>
                        <p>
                          Seats are held for 15 minutes. If you paid, check the
                          status before retrying.
                        </p>
                        <button onClick={() => run("verify", { id: b.id })}>
                          Check payment ↗
                        </button>
                        {b.state !== "Pending" && (
                          <Link href={"/events/" + b.event_id}>
                            Register again ↗
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                  {b.ticket && b.status !== "Refunded" && (
                    <QRCodeSVG value={b.ticket} size={152} marginSize={3} />
                  )}
                </section>
              );
            })}
          </>
        )}
        {page === "manage" &&
          (managed.length ? (
            <Workspace
              review={review}
              data={data}
              clubs={managed.map((c) => c.name)}
              run={run}
              busy={busy}
            />
          ) : (
            <p>
              No club assignments for {user.email}. Ask the central admin to add
              this email.
            </p>
          ))}
      </main>
      <div className="shell row bottom">
        <small>Events by E-Cell {user.demo ? " · Demo workspace" : ""}</small>
        <Link href="/manage">Manager dashboard ↗</Link>
      </div>
      {notice && (
        <button role="alert" className="toast" onClick={() => setNotice("")}>
          {notice}
          <X />
        </button>
      )}
    </div>
  );
}
function Workspace({
  review,
  data,
  clubs,
  run,
  busy,
}: {
  data: Site;
  review?: React.ReactNode;
  clubs: string[];
  run: Run;
  busy: boolean;
}) {
  const { events, bookings, user } = data;
  const [club, setClub] = useState(
      review && clubs.includes("E-Cell") ? "E-Cell" : clubs[0],
    ),
    [limit, setLimit] = useState(30),
    [editing, edit] = useState<Show | null>(),
    [team, setTeam] = useState(false),
    [selected, select] = useState(""),
    [search, setSearch] = useState("");
  useEffect(() => {
    const hash = decodeURIComponent(location.hash.slice(1));
    const e = events.find((e) => e.id === hash && clubs.includes(e.club));
    if (e) {
      setClub(e.club);
      select(e.id);
    } else if (hash === "team") setTeam(true);
  }, []);
  const list = events.filter((e) => e.club === club);
  const show = list.find((e) => e.id === selected);
  const rows = bookings.filter((b) =>
    show ? b.event_id === selected : list.some((e) => e.id === b.event_id),
  );
  const sold = rows.filter((b) => b.ticket && b.status !== "Refunded");
  const tickets = rows.filter((b) =>
    [b.attendee, b.email, b.id, b.ticket, b.status, b.state]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  if (editing !== undefined)
    return (
      <Editor
        event={editing}
        club={club}
        run={run}
        busy={busy}
        cancel={() => edit(undefined)}
      />
    );
  return (
    <>
      <div className="row listing">
        <h1>Club dashboard</h1>
        <div className="tools">
          {user.admin && (
            <>
              <Link className="pill" href="/admin">
                Reports ↗
              </Link>
              <button className="pill" onClick={() => setTeam(!team)}>
                Clubs & managers
              </button>
            </>
          )}
          <button className="pill accent" onClick={() => edit(null)}>
            <Plus />
            New event
          </button>
        </div>
      </div>
      {team && user.admin && (
        <section className="panel stack">
          <h2>Clubs & managers</h2>
          <form
            className="tools"
            onSubmit={(e) => run("club", values(e), "/manage#team")}
          >
            <input required name="name" placeholder="Club name" />
            <input name="description" placeholder="Description" />
            <button className="pill">Create club</button>
          </form>
          <form
            className="tools"
            onSubmit={(e) => run("manager", values(e), "/manage#team")}
          >
            <select name="club">
              {clubs.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              type="email"
              required
              name="email"
              placeholder="Manager email"
            />
            <button className="pill">Assign manager</button>
          </form>
          {data.managers.map((m) => (
            <div className="row" key={m.club + m.email}>
              {m.club} · {m.email}
              <button
                onClick={() =>
                  run("manager", { ...m, remove: true }, "/manage#team")
                }
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      )}
      <div className="row listing">
        <div className="tools">
          <select
            aria-label="Managed club"
            value={club}
            onChange={(e) => {
              setClub(e.target.value);
              select("");
            }}
          >
            {clubs.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Managed event"
            value={selected}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All events</option>
            {list.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </div>
        <small>
          {user.email} · {data.pay}
        </small>
      </div>
      {club === "E-Cell" && !show && review}
      <div className="cards">
        {[
          [
            "Revenue",
            "₹" +
              sold.reduce((n, b) => n + b.amount, 0).toLocaleString("en-IN"),
          ],
          ["Tickets", sold.length],
          ["Checked in", sold.filter((b) => b.status === "Checked in").length],
        ].map(([name, value]) => (
          <div className="panel" key={name}>
            <small>{name}</small>
            <h2>{value}</h2>
          </div>
        ))}
      </div>
      <section className="panel stack">
        <h2>Events</h2>
        {club === "E-Cell" && !show && !data.readOnly && (
          <div className="row item">
            <div>
              <Link href="/singularity-hack">Singularity Hack ↗</Link>
              <p>Finalist team confirmation · ₹1,000 per team</p>
            </div>
            {user.admin && (
              <Link className="pill" href="/admin#singularity">
                Responses & overview ↗
              </Link>
            )}
          </div>
        )}
        {!list.length && club !== "E-Cell" && (
          <p>Create your first event above.</p>
        )}
        {list
          .filter((e) => !show || show.id === e.id)
          .map((e) => (
            <div className="row item" key={e.id}>
              <div>
                <Link href={"/events/" + e.id}>{e.name} ↗</Link>
                <p>
                  {e.published ? "Published" : "Draft"} · {fmt(e.date)} ·{" "}
                  {e.remaining} of {e.capacity} seats available
                </p>
              </div>
              <div className="tools">
                <button className="pill" onClick={() => edit(e)}>
                  Edit
                </button>
                <button className="pill" onClick={() => select(e.id)}>
                  <ScanLine />
                  Check in
                </button>
              </div>
            </div>
          ))}
      </section>
      {show && <Scanner key={show.id} event={show.id} run={run} />}
      <section className="panel stack">
        <div className="row">
          <h2>Registrations</h2>
          <button onClick={() => download(tickets)}>
            <Download />
            CSV
          </button>
        </div>
        <input
          placeholder="Search name, email, order or ticket"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {!tickets.length && <p>No registrations found.</p>}
        {tickets.slice(0, limit).map((b) => (
          <details key={b.id}>
            <summary>
              {b.attendee} · {list.find((e) => e.id === b.event_id)?.name} ·{" "}
              {b.status || b.state} · {price(b.amount)}
            </summary>
            <p>
              {b.email} · Order {b.id} · {b.payment_id || b.ticket}
            </p>
            {Object.entries(b.answers).map(([k, v]) => (
              <p key={k}>
                {k} — {v}
              </p>
            ))}
            {b.status === "Valid" && (
              <button
                className="pill"
                onClick={() =>
                  run(
                    "scan",
                    { event: b.event_id, id: b.ticket },
                    "/manage#" + b.event_id,
                  )
                }
              >
                Check in
              </button>
            )}
            {["Pending", "Expired", "Failed"].includes(b.state) && (
              <button onClick={() => run("verify", { id: b.id })}>
                Verify payment
              </button>
            )}
          </details>
        ))}
        {tickets.length > limit && (
          <button onClick={() => setLimit(limit + 30)}>
            Show more registrations
          </button>
        )}
      </section>
    </>
  );
}
function download(rows: Booking[]) {
  const csv = [
    ["Event ID", "Order ID", "Name", "Email", "Amount", "Status", "Responses"],
    ...rows.map((b) => [
      b.event_id,
      b.id,
      b.attendee,
      b.email,
      b.amount,
      b.status || b.state,
      JSON.stringify(b.answers),
    ]),
  ]
    .map((r) =>
      r
        .map(
          (c) =>
            '"' +
            String(c)
              .replace(/^([\s=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "registrations.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Scanner({ event, run }: { event: string; run: Run }) {
  const [camera, setCamera] = useState(false),
    [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!camera) return;
    let closed = false,
      stream: MediaStream | undefined,
      frame = 0;
    async function start() {
      const { default: scan } = await import("jsqr");
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (closed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const el = video.current!;
      el.srcObject = stream;
      await el.play();
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 360;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      function read() {
        if (closed) return;
        ctx.drawImage(el, 0, 0, 480, 360);
        const match = scan(ctx.getImageData(0, 0, 480, 360).data, 480, 360);
        if (match) {
          setCamera(false);
          run("scan", { event, id: match.data }, "/manage#" + event);
        } else frame = window.setTimeout(read, 180);
      }
      read();
    }
    start().catch(() => {
      setCamera(false);
      setError("Camera unavailable. Enter the ticket ID below.");
    });
    return () => {
      closed = true;
      clearTimeout(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera, event]);
  return (
    <section className="panel stack">
      <button onClick={() => setCamera(!camera)}>
        <ScanLine />
        {camera ? "Stop camera" : "Scan QR code"}
      </button>
      {camera && <video ref={video} playsInline muted />}
      {error}
      <form
        className="tools"
        onSubmit={(e) =>
          run("scan", { event, ...values(e) }, "/manage#" + event)
        }
      >
        <input name="id" required placeholder="Ticket ID" />
        <button className="pill">Check in</button>
      </form>
    </section>
  );
}
function Editor({
  event: e,
  club,
  run,
  busy,
  cancel,
}: {
  event: Show | null;
  club: string;
  run: Run;
  busy: boolean;
  cancel: () => void;
}) {
  const [questions, set] = useState<Question[]>(e?.questions || []),
    [art, setArt] = useState(e?.artwork || 0);
  function change(i: number, patch: Partial<Question>) {
    set(questions.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  }
  return (
    <form
      className="editor panel stack"
      onSubmit={(ev) => {
        const d = values(ev);
        run("save", {
          ...d,
          id: e?.id,
          club,
          questions,
          artwork: art,
          price: Number(d.price),
          capacity: Number(d.capacity),
          published: d.published === "on",
        });
      }}
    >
      <div className="row">
        <h2>
          {e ? "Edit event" : "New event"} · {club}
        </h2>
        <button type="button" onClick={cancel}>
          <X />
        </button>
      </div>
      <label>
        Event title
        <input name="name" defaultValue={e?.name} required />
      </label>
      <label>
        Description
        <textarea name="description" defaultValue={e?.description} required />
      </label>
      <label>
        Venue
        <input name="venue" required defaultValue={e?.venue} />
      </label>
      <div className="pair">
        <label>
          Date
          <input type="date" name="date" defaultValue={e?.date} required />
        </label>
        <label>
          Start time (IST)
          <input
            type="time"
            name="starts"
            defaultValue={e?.starts || "18:00"}
            required
          />
        </label>
        <label>
          Price in INR (0 for free)
          <input
            type="number"
            min="0"
            name="price"
            defaultValue={e?.price ?? 0}
            required
          />
        </label>
        <label>
          Capacity
          <input
            type="number"
            name="capacity"
            min="1"
            defaultValue={e?.capacity || 100}
            required
          />
        </label>
      </div>
      <div className="tools">
        {[0, 1, 2, 3].map((i) => (
          <button
            type="button"
            key={i}
            aria-label={"Cover " + (i + 1)}
            className="swatch"
            style={{
              backgroundImage: "url(/cover" + i + ".webp)",
              outline: art === i ? "2px solid var(--accent)" : "",
            }}
            onClick={() => setArt(i)}
          />
        ))}
      </div>
      <h3>Registration form</h3>
      <small>
        {stepsFor(questions).length + 1} steps including review. Name, phone and
        verified email are included in the first step.
      </small>
      {questions.map((q, i) => (
        <div className="panel stack" key={i}>
          <input
            placeholder="Your question"
            required
            value={q.label}
            onChange={(e) => change(i, { label: e.target.value })}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={!!q.newStep}
              onChange={(ev) => change(i, { newStep: ev.target.checked })}
            />
            Start a new step here
          </label>
          <div className="tools">
            <select
              value={q.kind}
              onChange={(e) =>
                change(i, { kind: e.target.value as Question["kind"] })
              }
            >
              <option>Text</option>
              <option>Paragraph</option>
              <option>Choice</option>
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => change(i, { required: e.target.checked })}
              />
              Required
            </label>
            {i > 0 && (
              <button
                type="button"
                aria-label="Move up"
                onClick={() => {
                  const a = questions.slice();
                  a.splice(i - 1, 0, ...a.splice(i, 1));
                  set(a);
                }}
              >
                <MoveUp />
              </button>
            )}
            <button
              type="button"
              aria-label="Remove question"
              onClick={() => set(questions.filter((_, j) => i !== j))}
            >
              <X />
            </button>
          </div>
          {q.kind === "Choice" && (
            <input
              required
              placeholder="Options separated by commas"
              value={q.options}
              onChange={(e) => change(i, { options: e.target.value })}
            />
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          set([
            ...questions,
            { kind: "Text", label: "", required: false, options: "" },
          ])
        }
      >
        <Plus />
        Add question to current step
      </button>
      <button
        type="button"
        onClick={() =>
          set([
            ...questions,
            {
              kind: "Text",
              label: "",
              required: true,
              options: "",
              newStep: true,
            },
          ])
        }
      >
        <Plus />
        Add step
      </button>
      <label className="check">
        <input name="published" type="checkbox" defaultChecked={e?.published} />
        Publish on the events page
      </label>
      <button className="pill accent" disabled={busy}>
        Save event
      </button>
    </form>
  );
}
