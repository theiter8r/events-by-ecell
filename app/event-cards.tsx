import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { LiveGradient } from "./live-gradient";
import { eventHref, eventTime, fmt, price, type Show } from "./models";
export function Poster({ show: e }: { show: Show }) {
  return (
    <div
      className={"art art" + e.artwork}
      style={{ backgroundImage: "url(/cover" + e.artwork + ".webp)" }}
    >
      <LiveGradient cover={e.artwork} />
      <span>{e.club} presents</span>
      <b>{e.name}</b>
      <div>
        {e.date ? fmt(e.date) : "Finalists"} <ArrowUpRight />
      </div>
    </div>
  );
}
export function Cards({ events }: { events: Show[] }) {
  return (
    <div className="cards">
      {events.map((e) => (
        <Link className="show" key={e.id} href={eventHref(e)}>
          <Poster show={e} />
          <div className="row">
            <small>{eventTime(e)}</small>
            <strong>
              {e.registrationClosed
                ? "Payment closed"
                : e.remaining <= 0
                  ? "Sold out"
                  : price(e.price) + (e.registrationUrl ? " / team" : "")}
            </strong>
          </div>
          <h3>{e.name}</h3>
          <div className="muted">
            <MapPin />
            {e.venue} · {e.club}
          </div>
        </Link>
      ))}
      {!events.length && <p>No matching events yet.</p>}
    </div>
  );
}
