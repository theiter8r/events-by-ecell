import type { Metadata } from "next";
import { cache } from "react";
import { demoSite, hostedDemo, query } from "./db";
import { fmt, type Show } from "./models";

type PublicEvent = Pick<Show, "name" | "date" | "starts" | "venue" | "club">;
export const publicEvent = cache(
  async (id: string): Promise<PublicEvent | undefined> => {
    if (!/^[\w-]{1,100}$/.test(id)) return;
    if (hostedDemo)
      return demoSite(
        { admin: false, email: "", clubs: [], demo: true },
        false,
      ).events.find((e) => e.published && e.id === id);
    return (
      await query<PublicEvent>(
        "select name,date::text,starts,venue,club from events where published and id=$1",
        [id],
      )
    )[0];
  },
);
export const pages = {
  "singularity-hack": [
    "Singularity",
    "Hack",
    "Confirm your finalist team, choose your track and submit your UPI payment reference.",
  ],
  "e-cell": [
    "E-Cell",
    "Events",
    "Explore E-Cell events and team registrations.",
  ],
  home: [
    "Your campus,",
    "after class.",
    "Discover campus events and book tickets with E-Cell.",
  ],
  events: [
    "Discover",
    "events.",
    "Explore upcoming talks, workshops and live shows on campus.",
  ],
  clubs: [
    "Meet the",
    "clubs.",
    "Get to know the student clubs behind campus events.",
  ],
};
export function social(
  page: keyof typeof pages,
  event?: PublicEvent,
  id?: string,
): Metadata {
  const base = new URL(
    process.env.SITE_URL || "https://events-by-ecell.vercel.app",
  );
  const path =
    page === "e-cell"
      ? "/clubs/E-Cell"
      : event
        ? "/events/" + id
        : page === "home"
          ? "/"
          : "/" + page;
  const title = event
    ? event.name + " | Events by E-Cell"
    : {
        "e-cell": "E-Cell | Events and team registrations",
        "singularity-hack": "Singularity Hack | Finalist team confirmation",
        home: "Events by E-Cell | Discover campus events",
        events: "Discover events | E-Cell",
        clubs: "Campus clubs | E-Cell",
      }[page];
  const description = event
    ? [event.club, fmt(event.date), event.starts + " IST", event.venue].join(
        " · ",
      )
    : pages[page][2];
  const alt = event
    ? event.name + " · " + description
    : pages[page].slice(0, 2).join(" ") + " — Events by E-Cell";
  const image = new URL(
    (event ? "/og/event-" + id : "/social/" + page) + ".jpg",
    base,
  ).href;
  return {
    title,
    description,
    openGraph: {
      siteName: "Events by E-Cell",
      title,
      description,
      type: "website",
      url: new URL(path, base),
      images: [
        { url: image, width: 1200, height: 630, type: "image/jpeg", alt },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt }],
    },
  };
}
