import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Ticket,
  Sparkle,
  MapPin,
  CalendarDays,
} from "lucide-react";
import { landing } from "./data";
import { eventHref, eventTime, price, type Show } from "./models";
import { Cards } from "./event-cards";
import { LiveGradient } from "./live-gradient";
import "./landing.css";

export const dynamic = "force-dynamic";
import { social } from "./social";
export const metadata = social("home");

function Pass({ event }: { event?: Show }) {
  return (
    <Link
      className="pass-link"
      href={event ? eventHref(event) : "/clubs"}
      aria-label={event ? "View " + event.name : "Explore campus clubs"}
    >
      <div className="metal-pass">
        <div className="pass-main">
          <div className="pass-top">
            <span className="brand">
              <i />
              E-Cell
            </span>
            <Sparkle fill="currentColor" />
          </div>
          <div className="pass-name">{event?.name || "Campus events"}</div>
          {event ? (
            <>
              <span>
                <CalendarDays />
                {eventTime(event)}
              </span>
              <span>
                <MapPin />
                {event.venue}
              </span>
            </>
          ) : (
            <span>
              Explore the clubs <ArrowUpRight />
            </span>
          )}
        </div>
        <div className="tear">
          <span>{event ? price(event.price) : "E-Cell"}</span>
          <i />
          <b>{event?.registrationUrl ? "TEAM" : "ADMIT ONE"}</b>
        </div>
      </div>
    </Link>
  );
}

export default async function Home() {
  const { user, events, now, clubs } = await landing();
  const upcoming = events.filter(
    (e) => e.published && (!e.date || e.date + "T" + e.starts > now),
  );
  const featured = upcoming.find((e) => e.remaining > 0);
  const wallet = user.email ? "/tickets" : "/login";
  return (
    <div className="landing">
      <div className="land-nav land-wrap">
        <Link href="/" className="brand">
          <i />
          E-Cell
        </Link>
        <div className="land-links">
          <Link href="/events">Discover</Link>
          <Link href="/clubs">Clubs</Link>
          <Link href="/tickets">My tickets</Link>
        </div>
        <div className="land-actions">
          <Link href="/manage">
            Organise <ArrowUpRight />
          </Link>
          <Link
            className="land-btn"
            href={user.email ? (user.admin ? "/admin" : "/tickets") : wallet}
          >
            {user.email
              ? user.admin
                ? "Reports"
                : "Ticket wallet"
              : "Sign in"}{" "}
            <ArrowRight />
          </Link>
        </div>
      </div>
      <main>
        <section className="billboard">
          <div className="land-art">
            <LiveGradient />
          </div>
          <div className="land-wrap hero-grid">
            <div className="intro">
              <div className="overline">
                <i /> Events by E-Cell
              </div>
              <h1>
                Your campus,
                <br />
                <em>after class.</em>
              </h1>
              <p>
                Explore campus events, meet the clubs behind them and register
                with your team.
              </p>
              <div className="hero-links">
                <Link href="/events" className="land-btn solid">
                  Discover events <ArrowRight />
                </Link>
                <Link href="/clubs">
                  Explore clubs <ArrowUpRight />
                </Link>
              </div>
            </div>
            <Pass event={featured} />
          </div>
        </section>
        <div className="land-wrap">
          <section className="land-block">
            <div className="land-title">
              <h2>Coming up</h2>
              <Link href="/events">
                All events <ArrowUpRight />
              </Link>
            </div>
            {upcoming.length ? (
              <div className="portal preview-events">
                <Cards events={upcoming.slice(0, 4)} />
              </div>
            ) : (
              <p>
                New events will appear here as clubs publish them.{" "}
                <Link href="/clubs">Meet the clubs ↗</Link>
              </p>
            )}
          </section>
          {clubs.length > 0 && (
            <section className="land-block">
              <div className="land-title">
                <h2>Behind the events</h2>
                <Link href="/clubs">
                  All clubs <ArrowUpRight />
                </Link>
              </div>
              <div className="club-wall">
                {clubs.slice(0, 6).map((c, i) => (
                  <Link
                    key={c.name}
                    href={"/clubs/" + encodeURIComponent(c.name)}
                  >
                    <i
                      style={{
                        backgroundImage: "url(/cover" + (i % 4) + ".webp)",
                      }}
                    />
                    {c.name}
                    <ArrowUpRight />
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section className="organise-band">
            <div>
              <h2>Running a club?</h2>
              <p>Build registration forms, sell tickets and check in guests.</p>
            </div>
            <Link className="land-btn solid" href="/manage">
              Organise an event <ArrowUpRight />
            </Link>
          </section>
        </div>
      </main>
      <footer className="land-wrap">
        <span>Events by E-Cell {user.demo ? " · Demo" : ""}</span>
        <Link href="/tickets">
          <Ticket /> My tickets
        </Link>
        <Link href="/manage">
          Manager dashboard <ArrowUpRight />
        </Link>
      </footer>
    </div>
  );
}
