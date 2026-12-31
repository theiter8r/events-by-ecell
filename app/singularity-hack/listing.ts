import { paymentClosed, tracks } from "./rules";
import { query } from "../db";
import { sharedRead } from "../shared-read";
import type { Show } from "../models";

export const availability = sharedRead(3000, async () => {
  return query<{ track: string; remaining: number }>(
    "select t.track, (20-count(p.id))::int remaining from singularity_tracks t left join singularity_payments p on p.track=t.track and (p.state in ('Confirmed','Review') or (p.state='Pending' and (p.method is null or p.expires_at>now()))) where t.track=any($1) group by t.track",
    [[...tracks]],
  );
});

export const finalistEvent = {
  id: "singularity-hack",
  club: "E-Cell",
  name: "Singularity 2.0",
  date: "",
  capacity: tracks.length * 20,
  artwork: 1,
};

// Finalist registration has its own roster and checkout, independent of ticket orders.
export async function withFinalists(events: Show[]) {
  const slots = await availability();
  const event: Show = {
    ...finalistEvent,
    starts: "",
    venue: "Finalists only",
    description: "RSVP Form",
    price: 1000,
    published: true,
    questions: [],
    registrationClosed: paymentClosed(),
    remaining: paymentClosed() ? 0 : slots.reduce((n, s) => n + s.remaining, 0),
    registrationUrl: "/singularity-hack",
  };
  return [event, ...events];
}
