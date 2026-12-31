"use client";
import { useSwitcher } from "./use-switcher";
import Link from "next/link";
import { useState, useLayoutEffect, useRef, type ReactNode } from "react";
import {
  Compass,
  Users,
  Ticket,
  PanelsTopLeft,
  ArrowUpRight,
  ArrowRight,
  LogOut,
  Search,
  LayoutGrid,
  List,
  X,
  Check,
  ChevronDown,
  CalendarDays,
  ChartNoAxesCombined,
  PanelLeft,
  Menu,
  ScanBarcode,
} from "lucide-react";
import { LiveGradient } from "./live-gradient";
import {
  eventHref,
  eventTime,
  fmt,
  price,
  type Site,
  type Show,
} from "./models";
import { shift } from "./report";

export function Navigation({
  user,
  page,
  logout,
  compact,
  toggle,
}: {
  user: Site["user"];
  page: string;
  logout: () => void;
  compact: boolean;
  toggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  const links = [
    {
      href: "/events",
      name: "Discover",
      Icon: Compass,
      active: page === "events",
    },
    { href: "/clubs", name: "Clubs", Icon: Users, active: page === "clubs" },
    {
      href: "/tickets",
      name: "My tickets",
      Icon: Ticket,
      active: page === "tickets",
    },
  ];
  if (!user.email || user.admin || user.clubs.length)
    links.push({
      href: "/manage",
      name: "Organise",
      Icon: PanelsTopLeft,
      active: page === "manage",
    });
  if (user.admin)
    links.push({
      href: "/admin",
      name: "Reports",
      Icon: ChartNoAxesCombined,
      active: page === "admin",
    });
  return (
    <aside className={"rail" + (open ? " expanded" : "")}>
      <div className="rail-head">
        <Link className="brand" href="/">
          <i />
          E-Cell
        </Link>
        <button
          className="collapse"
          aria-label={compact ? "Expand navigation" : "Collapse navigation"}
          onClick={toggle}
        >
          <PanelLeft />
        </button>
        <button
          className="mobile-menu"
          aria-expanded={open}
          aria-label="Menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <div className="rail-body" onClick={() => setOpen(false)}>
        <div className="side-links">
          {links.map(({ name, href, Icon, active }) => (
            <Link
              key={href}
              href={href}
              title={name}
              aria-current={active ? "page" : undefined}
            >
              <Icon />
              <span>{name}</span>
            </Link>
          ))}
        </div>
        <Link className="wallet" href="/tickets">
          <LiveGradient />
          <div className="glass-ticket">
            <Ticket />
            <ScanBarcode />
          </div>
          <b>
            Ticket wallet <ArrowUpRight />
          </b>
        </Link>
        <div className="member">
          {user.email ? (
            <>
              <span className="avatar">{user.email[0].toUpperCase()}</span>
              <div>
                <b>{user.email.split("@")[0]}</b>
                <small>
                  {user.admin
                    ? "Admin"
                    : user.clubs.length
                      ? "Manager"
                      : "Attendee"}
                </small>
              </div>
              <button aria-label="Sign out" title="Sign out" onClick={logout}>
                <LogOut />
              </button>
            </>
          ) : (
            <Link href="/login" title="Sign in">
              Sign in <ArrowRight />
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}

const options = ["Upcoming", "Ongoing", "Past", "All", "My events"] as const;
type Tab = (typeof options)[number];
export function phase(e: Show, now: string): Tab {
  if (!e.date || e.date + "T" + e.starts > now) return "Upcoming";
  return e.date === now.slice(0, 10) ? "Ongoing" : "Past";
}
function Filter({
  title,
  value,
  choices,
  onChange,
}: {
  title: string;
  value: string;
  choices: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className={"filter-chip" + (value ? " picked" : "")}>
      <span>{value || title}</span>
      <ChevronDown />
      <select
        aria-label={title}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{title}</option>
        {choices.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </div>
  );
}
export function Discover({
  data,
  render,
}: {
  data: Site;
  render: (events: Show[]) => ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("Upcoming"),
    [club, setClub] = useState(""),
    [fee, setFee] = useState(""),
    [when, setWhen] = useState(""),
    [open, setOpen] = useState(false),
    [search, setSearch] = useState(""),
    [rows, setRows] = useState(false);
  const group = useSwitcher<HTMLDivElement>(tab);
  const filters = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<Element, DOMRect>());
  useLayoutEffect(() => {
    const next = new Map<Element, DOMRect>();
    for (const chip of Array.from(filters.current!.children)) {
      const prev = positions.current.get(chip);
      const box = chip.getBoundingClientRect();
      next.set(chip, box);
      if (!prev || matchMedia("(prefers-reduced-motion: reduce)").matches)
        continue;
      const dx = prev.left - box.left,
        dy = prev.top - box.top;
      if (dx || dy)
        chip.animate(
          [{ translate: dx + "px " + dy + "px" }, { translate: "0 0" }],
          { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" },
        );
    }
    positions.current = next;
  }, [tab, club, fee, when, open]);

  const mine = new Set(
    data.bookings
      .filter((b) => b.ticket && b.status !== "Refunded")
      .map((b) => b.event_id),
  );
  const events = data.events.filter((e) => e.published);
  const matches = (e: Show, t: Tab) =>
    t === "All" ||
    (t === "My events" ? mine.has(e.id) : phase(e, data.now) === t);
  const showOpen = tab !== "Past" && tab !== "Ongoing";
  const filtered = events.filter((e) => {
    if (
      !matches(e, tab) ||
      (club && e.club !== club) ||
      (fee && (fee === "Free") !== (e.price === 0))
    )
      return false;
    if (
      showOpen &&
      open &&
      (phase(e, data.now) !== "Upcoming" || e.remaining <= 0)
    )
      return false;
    if (when && !e.date) return false;
    if (when === "Today" && e.date !== data.today) return false;
    if (when === "This month" && e.date.slice(0, 7) !== data.today.slice(0, 7))
      return false;
    if (
      when === "Next 7 days" &&
      (e.date < data.today || e.date > shift(data.today, 6))
    )
      return false;
    if (
      when === "Last 7 days" &&
      (e.date > data.today || e.date < shift(data.today, -6))
    )
      return false;
    return [e.club, e.name, e.venue]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
  });
  if (tab === "Past") filtered.reverse();
  const changed = !!(club || fee || when || open || search);
  function clear() {
    setClub("");
    setFee("");
    setWhen("");
    setOpen(false);
    setSearch("");
  }
  return (
    <section className="discover">
      <div className="dischead">
        <h1>
          <Compass />
          Discover
        </h1>
        <div className="quick-search">
          <Search />
          <input
            type="search"
            aria-label="Search events"
            placeholder="Search events"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <Spotlight
        events={events
          .filter((e) => phase(e, data.now) === "Upcoming" && e.remaining > 0)
          .slice(0, 5)}
      />
      <div className="club-strip">
        <Link href="/clubs">
          Browse clubs <ArrowUpRight />
        </Link>
        {data.clubs.map((c, i) => (
          <button
            key={c.name}
            aria-pressed={club === c.name}
            onClick={() => setClub(club === c.name ? "" : c.name)}
          >
            <i style={{ backgroundImage: "url(/cover" + (i % 4) + ".webp)" }} />
            {c.name}
          </button>
        ))}
      </div>
      <div className="tabrow">
        <div className="switcher" ref={group}>
          {options.map((t) => (
            <button
              aria-pressed={t === tab}
              key={t}
              onClick={() => {
                setTab(t);
                if (t === "Past" || t === "Ongoing") setOpen(false);
                if (when.endsWith("days")) setWhen("");
              }}
            >
              {t}
              <span>{events.filter((e) => matches(e, t)).length}</span>
            </button>
          ))}
        </div>
        <div className="mode">
          {[LayoutGrid, List].map((Icon, i) => (
            <button
              key={i}
              aria-label={i ? "List view" : "Grid view"}
              aria-pressed={rows === !!i}
              onClick={() => setRows(!!i)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className="filterline" ref={filters}>
        {showOpen && (
          <button
            className="filter-chip"
            aria-pressed={open}
            onClick={() => setOpen(!open)}
          >
            {open && <Check />}Registration open
          </button>
        )}
        <Filter
          title="Dates"
          value={when}
          choices={[
            "Today",
            tab === "Past" ? "Last 7 days" : "Next 7 days",
            "This month",
          ]}
          onChange={setWhen}
        />
        <Filter
          title="Price"
          value={fee}
          choices={["Free", "Paid"]}
          onChange={setFee}
        />
        <Filter
          title="Club"
          value={club}
          choices={data.clubs.map((c) => c.name)}
          onChange={setClub}
        />
        {changed && (
          <button className="reset" onClick={clear}>
            Reset <X />
          </button>
        )}
      </div>
      <div className={"results" + (rows ? " as-list" : "")} key={tab + rows}>
        {filtered.length ? (
          render(filtered)
        ) : (
          <div className="nothing" role="status">
            <CalendarDays />
            <h3>
              {changed
                ? "No matching events"
                : tab === "My events"
                  ? "No registrations yet"
                  : tab === "Ongoing"
                    ? "No events in progress"
                    : "No events here yet"}
            </h3>
            {changed ? (
              <button onClick={clear}>Clear filters</button>
            ) : tab === "My events" && !data.user.email ? (
              <Link href="/login?next=/tickets">
                Sign in to see your tickets ↗
              </Link>
            ) : (
              <button
                onClick={() => setTab(tab === "Upcoming" ? "All" : "Upcoming")}
              >
                Browse {tab === "Upcoming" ? "all" : "upcoming"} events{" "}
                <ArrowRight />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Spotlight({ events }: { events: Show[] }) {
  const [index, choose] = useState(0);
  const e = events[index] ?? events[0];
  if (!e) return null;
  return (
    <section className="spotlight" aria-label="Featured events">
      <div
        className="light-field"
        style={{ backgroundImage: "url(/cover" + e.artwork + ".webp)" }}
        key={e.artwork}
      >
        <LiveGradient cover={e.artwork} />
      </div>
      <Link className="feature-link" href={eventHref(e)} key={e.id}>
        <div className="feature-info" aria-live="polite">
          <small>
            <i />
            Featured · {e.club}
          </small>
          <h2>{e.name}</h2>
          <p>
            {eventTime(e)} · {e.venue}
          </p>
          <span>
            View event <ArrowRight />
          </span>
        </div>
        <div className="feature-stub" aria-hidden="true">
          <div>
            {e.registrationUrl ? <Users /> : <Ticket />}
            E-Cell
          </div>
          <b>{e.date ? fmt(e.date) : "Finalists"}</b>
          <div>
            {price(e.price)}
            {e.registrationUrl ? " / team" : <ScanBarcode />}
          </div>
        </div>
      </Link>
      {events.length > 1 && (
        <div className="pagers">
          {events.map((item) => (
            <button
              key={item.id}
              aria-label={"Feature " + item.name}
              aria-pressed={item.id === e.id}
              onClick={() => choose(events.indexOf(item))}
            />
          ))}
        </div>
      )}
    </section>
  );
}
