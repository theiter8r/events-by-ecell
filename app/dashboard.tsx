"use client";
import { useSwitcher } from "./use-switcher";
import { useRouter } from "next/navigation";
import { useState, useRef, useMemo, useEffect } from "react";
import {
  LayoutGrid,
  CalendarDays,
  Ticket,
  IndianRupee,
  Sheet,
  ChevronDown,
  ArrowUpRight,
  X,
  ScanLine,
  ChartNoAxesCombined,
  Landmark,
  Search,
  ScanBarcode,
  ArrowRight,
} from "lucide-react";
import "./reports.css";
import { report, type Data } from "./report";
const num = (n: number) => n.toLocaleString("en-IN");
const cash = (n: number) => "₹" + num(n);
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const colors = [
  "var(--teal)",
  "var(--pink)",
  "var(--orange)",
  "var(--cream)",
  "var(--blue)",
];
const nav = ["Overview", "Events", "Tickets", "Revenue"];
const icons = [LayoutGrid, CalendarDays, Ticket, ChartNoAxesCombined];
export default function Dashboard({
  data,
  ready,
  finalists,
}: {
  finalists?: React.ReactNode;
  data: Data;
  ready: boolean;
}) {
  const [view, setView] = useState(0),
    [days, setDays] = useState(30),
    [club, setClub] = useState(""),
    [event, setEvent] = useState(""),
    [query, setQuery] = useState(""),
    [metric, setMetric] = useState("Revenue"),
    [hover, setHover] = useState<number>(),
    [page, setPage] = useState(0);
  const router = useRouter();
  useEffect(() => {
    if (data.demo) return;
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, data.demo]);
  const switcher = useSwitcher<HTMLElement>(view);
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState(""),
    [link, setLink] = useState("");
  const clubs = Array.from(
    new Set(["E-Cell", ...data.events.map((e) => e.club)]),
  );
  const r = useMemo(
    () => report(data, { club, event, days }),
    [data, club, event, days],
  );
  const overview = view === 0;
  const latest = r.tickets.slice(-4).reverse();
  const rate = r.valid.length
    ? Math.round((100 * r.checked) / r.valid.length)
    : 0;
  const upcoming = r.rows.filter((e) => e.date >= data.today).length;
  const [rank, setRank] = useState<"Revenue" | "Tickets">("Revenue");
  const bars = useMemo(
    () =>
      Array.from(new Set(r.rows.map((e) => e.club)), (name) => {
        const items = r.rows.filter((e) => e.club === name);
        return {
          name,
          value: items.reduce(
            (sum, e) => sum + (rank === "Revenue" ? e.revenue : e.sold),
            0,
          ),
        };
      }).sort((a, b) => b.value - a.value),
    [r, rank],
  );
  function inspectTicket(id: string) {
    go(2);
    setQuery(id);
  }
  function selectClub(name: string) {
    reset();
    setClub(name);
    setEvent("");
  }

  const money = metric === "Revenue";
  const series = r.series.map((p) => (money ? p.revenue : p.sold));
  const max = Math.max(4, ...series),
    unit = 10 ** Math.floor(Math.log10(max / 4)),
    step = Math.ceil(max / 4 / unit) * unit;
  const points = series.map((v, i) => [
    (i * 700) / (days - 1),
    180 - (v / (4 * step)) * 180,
  ]);
  const line = points
    .map(([x, y], i) => {
      if (!i) return "M0 " + y;
      const [a, b] = points[i - 1];
      return (
        "C" +
        (a + x) / 2 +
        " " +
        b +
        " " +
        (a + x) / 2 +
        " " +
        y +
        " " +
        x +
        " " +
        y
      );
    })
    .join(" ");
  let end = 0;
  const shares = clubs
    .map((name) => ({
      name,
      value: r.rows
        .filter((e) => e.club === name)
        .reduce((a, e) => a + e.revenue, 0),
    }))
    .filter((s) => s.value)
    .sort((a, b) => b.value - a.value);
  const ring = shares
    .map(({ value }, i) => {
      const start = end;
      end += (360 * value) / r.total;
      return (
        colors[i % 5] +
        " " +
        start +
        "deg " +
        Math.max(start, end - 2) +
        "deg, #121217  " +
        Math.max(start, end - 2) +
        "deg " +
        end +
        "deg"
      );
    })
    .join(",");
  function reset() {
    setPage(0);
    setHover(undefined);
    setQuery("");
  }
  function go(i: number) {
    reset();
    setView(i);
    setMetric("Revenue");
  }
  const match = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const tickets = view === 2;
  const rows = tickets
    ? r.tickets
        .slice()
        .reverse()
        .map((t) => ({
          ...t,
          name: r.rows.find((e) => e.id === t.event_id)?.name || "",
        }))
        .filter((t) => match(t.id + t.name + t.status))
    : r.rows
        .filter((e) => match(e.name + e.club))
        .sort((a, b) => b.revenue - a.revenue);
  const size = view === 0 ? 5 : 12;
  async function sync() {
    setMessage("Exporting…");
    setLink("");
    try {
      const response = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ club, event, days }),
      });
      const result = await response.json();
      setMessage(result.error || "Report updated.");
      setLink(result.url || "");
    } catch {
      setMessage("Unable to export. Check your connection and admin access.");
    }
  }
  return (
    <div className={"reports" + (overview ? " overview" : "")}>
      <header>
        <div className="wrap bar">
          <div className="report-title">
            <ChartNoAxesCombined />
            Reports
          </div>
          {data.demo && <small>Demo data</small>}
        </div>
        <div className="wrap report-switch">
          <nav ref={switcher} className="switcher" aria-label="Report sections">
            {nav.map((label, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={label}
                  aria-pressed={view === i}
                  className={view === i ? "active" : ""}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="wrap" key={view}>
        <section className="heading">
          <h1>{nav[view]}</h1>
          <div className="filters">
            <label>
              <Landmark />
              <select
                aria-label="Club"
                value={club}
                onChange={(e) => {
                  reset();
                  setClub(e.target.value);
                  setEvent("");
                }}
              >
                <option value="">All clubs</option>
                {clubs.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <label>
              <CalendarDays />
              <select
                aria-label="Period"
                value={days}
                onChange={(e) => {
                  reset();
                  setDays(+e.target.value);
                }}
              >
                {[7, 30, 90].map((d) => (
                  <option value={d} key={d}>
                    Last {d} days
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button
              className="primary"
              onClick={() => {
                setLink("");
                setMessage("");
                dialog.current?.showModal();
              }}
            >
              <Sheet />
              Google Sheets
            </button>
          </div>
        </section>
        {overview &&
          (!event || event === "singularity-hack") &&
          (!club || club === "E-Cell") &&
          finalists}
        {event && (
          <button
            className="chip"
            onClick={() => {
              reset();
              setEvent("");
            }}
          >
            {r.rows[0]?.name}
            <X />
          </button>
        )}
        {!overview && (
          <div className="stats">
            {[
              ["Total revenue", cash(r.total), IndianRupee, "After refunds", 3],
              [
                "Tickets issued",
                num(r.valid.length),
                Ticket,
                "Excludes refunds",
                2,
              ],
              [
                "Total events",
                num(r.rows.length),
                CalendarDays,
                upcoming + " upcoming",
                1,
              ],
              [
                "Check-ins",
                num(r.checked),
                ScanLine,
                (r.valid.length
                  ? Math.round((r.checked / r.valid.length) * 100)
                  : 0) + "% of tickets",
                2,
              ],
            ].map(([label, value, Icon, detail, to], i) => {
              const Glyph = Icon as typeof Ticket;
              return (
                <button
                  className="card stat"
                  key={i}
                  onClick={() => {
                    go(Number(to));
                    if (i === 3) setQuery("Checked in");
                  }}
                >
                  <div>
                    <span style={{ color: colors[i] }}>
                      <Glyph />
                    </span>
                    {String(label)}
                    <ArrowUpRight />
                  </div>
                  <strong>{String(value)}</strong>
                  <small>{String(detail)}</small>
                </button>
              );
            })}
          </div>
        )}
        {(view === 0 || view === 3) && (
          <div className={overview ? "insight-layout" : "charts"}>
            <section className="card chart">
              <div className="title">
                <div className="trend-total">
                  <h2>{money ? "Total revenue" : "Tickets issued"}</h2>
                  <strong>{money ? cash(r.total) : num(r.valid.length)}</strong>
                </div>
                <div className="toggle">
                  {["Revenue", "Tickets"].map((m) => (
                    <button
                      key={m}
                      aria-pressed={metric === m}
                      className={metric === m ? "selected" : ""}
                      onClick={() => setMetric(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div
                className="plot"
                tabIndex={0}
                role="slider"
                aria-label={metric + " by day"}
                aria-valuemin={1}
                aria-valuemax={days}
                aria-valuenow={(hover ?? days - 1) + 1}
                aria-valuetext={
                  date(r.series[hover ?? days - 1].date) +
                  " " +
                  (money
                    ? cash(series[hover ?? days - 1])
                    : series[hover ?? days - 1])
                }
                onFocus={() => setHover((h) => h ?? days - 1)}
                onBlur={() => setHover(undefined)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    setHover((h) =>
                      Math.min(
                        days - 1,
                        Math.max(
                          0,
                          (h ?? days - 1) + (e.key === "ArrowLeft" ? -1 : 1),
                        ),
                      ),
                    );
                  }
                }}
                onPointerMove={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  setHover(
                    Math.max(
                      0,
                      Math.min(
                        days - 1,
                        Math.round(
                          ((e.clientX - box.left) / box.width) * (days - 1),
                        ),
                      ),
                    ),
                  );
                }}
                onPointerLeave={() => setHover(undefined)}
              >
                {[4, 3, 2, 1, 0].map((n) => (
                  <div
                    className="grid"
                    style={{ top: (4 - n) * 25 + "%" }}
                    key={n}
                  >
                    <small>
                      {money ? "₹" : ""}
                      {step * n >= 1000 ? (step * n) / 1000 + "k" : step * n}
                    </small>
                  </div>
                ))}
                <svg
                  viewBox="0 0 700 180"
                  preserveAspectRatio="none"
                  aria-label={metric + " per day"}
                >
                  <defs>
                    <linearGradient id="accent-stroke">
                      <stop stopColor="var(--teal)" />
                      <stop offset=".55" stopColor="var(--cream)" />
                      <stop offset="1" stopColor="var(--teal)" />
                    </linearGradient>
                    <linearGradient id="fill" x2="0" y2="1">
                      <stop stopColor="var(--teal)" stopOpacity=".4" />
                      <stop
                        offset="1"
                        stopColor="var(--teal)"
                        stopOpacity=".01"
                      />
                    </linearGradient>
                  </defs>
                  <path d={line + " L700 180 H0Z"} fill="url(#fill)" />
                  <path
                    key={metric + days + club + event}
                    pathLength={1}
                    className="trend-line"
                    d={line}
                    fill="none"
                    stroke="url(#accent-stroke)"
                    strokeWidth="2.5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {hover !== undefined && (
                  <div
                    className="cursor"
                    style={{ left: (hover / (days - 1)) * 100 + "%" }}
                  >
                    <i style={{ top: (points[hover][1] / 180) * 100 + "%" }} />
                    <b
                      style={{
                        right: hover > days / 2 ? 10 : undefined,
                        left: hover <= days / 2 ? 10 : undefined,
                        top:
                          Math.max(0, (points[hover][1] / 180) * 100 - 26) +
                          "%",
                      }}
                    >
                      {date(r.series[hover].date)} ·{" "}
                      {money ? cash(series[hover]) : series[hover]}
                    </b>
                  </div>
                )}
                <footer>
                  {Array.from({ length: 5 }, (_, i) => (
                    <small key={i}>
                      {date(r.series[Math.round((i * (days - 1)) / 4)].date)}
                    </small>
                  ))}
                </footer>
              </div>
              <div className="trend-foot">
                <span>
                  Daily average{" "}
                  <b>
                    {money
                      ? cash(Math.round(r.total / days))
                      : num(+(r.valid.length / days).toFixed(1))}
                  </b>
                </span>
                <span>
                  {date(r.start)} – {date(data.today)}
                </span>
              </div>
            </section>
            {overview ? (
              <>
                <aside className="card ticket-activity">
                  <div className="title">
                    <h2>Ticket activity</h2>
                    <Ticket />
                  </div>
                  <button
                    className="ticket-stack"
                    onClick={() => go(2)}
                    aria-label="See ticket register"
                  >
                    <span className="front-pass">
                      <span className="pass-caption">
                        <Ticket /> {club || "All clubs"}
                        <ScanBarcode />
                      </span>
                      <span className="pass-count">
                        <span>
                          Tickets issued<strong>{num(r.valid.length)}</strong>
                        </span>
                        <ArrowUpRight />
                      </span>
                    </span>
                  </button>
                  <div className="activity-actions">
                    <button onClick={() => go(1)}>
                      <CalendarDays />
                      {r.rows.length} events
                    </button>
                    <button onClick={() => go(2)}>
                      Tickets <ArrowRight />
                    </button>
                  </div>
                  <div className="title">
                    <h2>Recent tickets</h2>
                    <button onClick={() => go(2)}>View all</button>
                  </div>
                  <div className="activity-list">
                    {latest.map((t) => {
                      const show = r.rows.find((e) => e.id === t.event_id);
                      return (
                        <button key={t.id} onClick={() => inspectTicket(t.id)}>
                          <i className={"poster p" + (show?.artwork ?? 0)} />
                          <span>
                            <b>{show?.name}</b>
                            <small>
                              {date(t.issued)} · {t.status}
                            </small>
                          </span>
                          <em
                            className={t.status === "Refunded" ? "refund" : ""}
                          >
                            {t.amount ? cash(t.amount) : "Free"}
                          </em>
                        </button>
                      );
                    })}
                    {!latest.length && <p>No tickets in this period.</p>}
                  </div>
                </aside>
                <div className="insight-lower">
                  <button
                    className="card attendance"
                    onClick={() => {
                      go(2);
                      setQuery("Checked in");
                    }}
                  >
                    <span>
                      <ScanLine /> Check-ins
                    </span>
                    <strong>{num(r.checked)}</strong>
                    <span>{rate}% of issued tickets</span>
                    <span className="check-track">
                      <i style={{ width: rate + "%" }} />
                    </span>
                    <span className="inspect">
                      View check-ins <ArrowUpRight />
                    </span>
                  </button>
                  <section className="card club-performance">
                    <div className="title">
                      <h2>By club</h2>
                      <div className="toggle">
                        {(["Revenue", "Tickets"] as const).map((m) => (
                          <button
                            key={m}
                            className={rank === m ? "selected" : ""}
                            aria-pressed={rank === m}
                            onClick={() => setRank(m)}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="club-bars" key={rank + days + club + event}>
                      {bars.map((b, i) => (
                        <button
                          key={b.name}
                          onClick={() => selectClub(b.name)}
                          title={
                            b.name +
                            " · " +
                            (rank === "Revenue" ? cash(b.value) : num(b.value))
                          }
                        >
                          <b>
                            {rank === "Revenue" ? cash(b.value) : num(b.value)}
                          </b>
                          <i
                            style={{
                              height:
                                Math.max(
                                  2,
                                  (b.value / Math.max(1, bars[0].value)) * 90,
                                ) + "px",
                              backgroundColor: colors[i % colors.length],
                            }}
                          />
                          <small>{b.name}</small>
                        </button>
                      ))}
                      {!bars.length && <p>No club data.</p>}
                    </div>
                  </section>
                </div>
              </>
            ) : (
              <section className="card breakdown">
                <h2>Revenue by club</h2>
                <div className="distribution">
                  <div
                    className="ring"
                    style={{
                      background: ring
                        ? "conic-gradient(" + ring + ")"
                        : "#333",
                    }}
                  >
                    <div>
                      <strong>{shares.length}</strong>
                      <small>{shares.length === 1 ? "Club" : "Clubs"}</small>
                    </div>
                  </div>
                  <div className="legend">
                    {shares.map((s, i) => (
                      <button
                        key={s.name}
                        onClick={() => {
                          reset();
                          setClub(s.name);
                          setEvent("");
                        }}
                      >
                        <i style={{ background: colors[i % 5] }} />
                        {s.name}
                        <b>{Math.round((s.value / r.total) * 100)}%</b>
                      </button>
                    ))}
                    {!shares.length && "No revenue"}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
        <section className="card table">
          <div className="title">
            <h2>
              {tickets
                ? "Ticket register"
                : view === 3
                  ? "Revenue by event"
                  : "Event performance"}
            </h2>
            {view === 0 ? (
              <button onClick={() => go(1)}>
                View all events <ArrowUpRight />
              </button>
            ) : (
              <label>
                <Search />
                <input
                  placeholder={tickets ? "Search tickets" : "Search events"}
                  value={query}
                  onChange={(e) => {
                    setPage(0);
                    setQuery(e.target.value);
                  }}
                />
              </label>
            )}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {(tickets
                    ? ["Ticket ID", "Event", "Issued", "Status", "Amount"]
                    : ["Event", "Club", "Date", "Tickets", "Revenue", "Status"]
                  ).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * size, page * size + size).map((e) =>
                  "issued" in e ? (
                    <tr key={e.id}>
                      <td>{e.id}</td>
                      <td>{e.name}</td>
                      <td>{date(e.issued)}</td>
                      <td>{e.status}</td>
                      <td>{cash(e.amount)}</td>
                    </tr>
                  ) : (
                    <tr key={e.id}>
                      <td>
                        <button
                          onClick={() => {
                            setEvent(e.id);
                            go(e.receipts ? 0 : 2);
                          }}
                        >
                          <i className={"poster p" + (e.artwork ?? 0)} />
                          {e.name}
                        </button>
                      </td>
                      <td>{e.club}</td>
                      <td>{e.date ? date(e.date) : "—"}</td>
                      <td>{e.sold}</td>
                      <td>{cash(e.revenue)}</td>
                      <td>
                        {e.receipts ? (
                          <span className="live">Team RSVP</span>
                        ) : (
                          <span
                            className={e.date < data.today ? "past" : "live"}
                          >
                            {e.date < data.today
                              ? "Ended"
                              : e.booked >= e.capacity
                                ? "Sold out"
                                : "Upcoming"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          {!rows.length && <p>No results for these filters.</p>}
          {view !== 0 && rows.length > size && (
            <div className="pages">
              <button disabled={!page} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              {page + 1} / {Math.ceil(rows.length / size)}
              <button
                disabled={(page + 1) * size >= rows.length}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </section>
        <p>
          Ticket metrics use issue dates in IST. Events include all dates.
          Revenue includes confirmed team payments and excludes refunded
          tickets.
        </p>
      </main>
      <dialog ref={dialog}>
        <div className="title">
          <h2>Google Sheets</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <p>
          Export totals, event performance and ticket records for{" "}
          {r.rows[0] && event ? r.rows[0].name : club || "all clubs"} from{" "}
          {r.start} to {data.today}. This replaces all values in the “E-Cell
          Report” tab. Search and pagination are ignored.
        </p>
        {data.demo && (
          <p>Demo data is active. Connect Supabase before exporting.</p>
        )}
        {!ready && (
          <p>
            Setup required. Share your spreadsheet with the Google service
            account as Editor and configure the server credentials listed in the
            README.
          </p>
        )}
        <button
          className="primary"
          disabled={
            !ready || data.demo || message === "Exporting…" || !r.rows.length
          }
          onClick={sync}
        >
          Export to Sheets
        </button>
        <p role="status">
          {message}{" "}
          {link && (
            <a href={link} target="_blank" rel="noreferrer">
              Open report ↗
            </a>
          )}
        </p>
      </dialog>
    </div>
  );
}
