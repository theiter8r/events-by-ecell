import { finalistEvent, withFinalists } from "./singularity-hack/listing";
import { sharedRead } from "./shared-read";
import { cache } from "react";
import { cookies } from "next/headers";
import { auth } from "./auth/client";
import { demoSite, hostedDemo, demo, query, today, occupancy } from "./db";
import { sample, type Data, type EventRow, type Ticket } from "./report";
import type { Site, User, Show, Club, Booking } from "./models";
export const identity = cache(async function identity(): Promise<User> {
  const token = (await cookies()).get("ec-session")?.value;
  let email = "";
  if (token && demo && ["admin", "manager", "guest"].includes(token))
    email = token + "@example.test";
  else if (!demo) {
    const { data } = await (await auth()).auth.getUser();
    if (data.user?.email_confirmed_at)
      email = data.user.email?.toLowerCase() || "";
  }
  const admin =
    !!email &&
    email ===
      (demo ? "admin@example.test" : process.env.ADMIN_EMAIL?.toLowerCase());
  const clubs = hostedDemo
    ? email === "manager@example.test"
      ? ["E-Cell"]
      : []
    : email
      ? (await query("select club from managers where email=$1", [email])).map(
          (x) => x.club,
        )
      : [];
  return { email, admin, clubs, demo };
});
export async function load(): Promise<Data> {
  if (!(await identity()).admin) throw Error("Admin access required");
  if (hostedDemo) return sample(today());
  const events = await query<EventRow>(
    "select id,name,club,date::text,capacity,artwork from events order by date,id",
  );
  const tickets = await query<Ticket>(
    "select t.id,t.event_id,t.issued::text,t.amount,t.status from tickets t left join orders o on o.id=t.order_id order by t.issued,o.created nulls first,t.id",
  );
  const receipts = await query<{ date: string; amount: number }>(`
    select (coalesce(reviewed_at,created) at time zone 'Asia/Kolkata')::date::text as date,
           sum(amount)::int as amount
    from singularity_payments where state='Confirmed' group by 1`);
  events.push({ ...finalistEvent, receipts });
  return { today: today(), events, tickets, demo };
}
export const sheetsReady = () =>
  Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_PRIVATE_KEY &&
    process.env.GOOGLE_SHEET_ID,
  );
const readClubs = () => query<Club>("select * from clubs order by name");
function readEvents(admin: boolean, email: string) {
  return query<Show & { day: string }>(
    `select e.*,date::text as day,(capacity-(${occupancy}))::int remaining from events e where published${email ? " or $1 or exists(select from managers where club=e.club and email=$2) or exists(select from orders where event_id=e.id and email=$2)" : ""} order by date,starts`,
    email ? [admin, email] : [],
  );
}
const publicListings = sharedRead(5000, () =>
  Promise.all([readClubs(), readEvents(false, "")]),
);
export async function landing() {
  const user = await identity();
  if (hostedDemo) return demoSite(user, false);
  const [clubs, events] = await publicListings();
  return {
    user,
    clubs,
    events: await withFinalists(
      events.map((row) => ({ ...row, date: row.day })),
    ),
    now: new Date(Date.now() + 19800000).toISOString().slice(0, 19),
  };
}
export async function site(work: boolean): Promise<Site> {
  const user = await identity();
  if (hostedDemo) return demoSite(user, work);
  const [clubs, events] = user.email
    ? await Promise.all([readClubs(), readEvents(user.admin, user.email)])
    : await publicListings();
  const bookings = user.email
    ? await query<Booking>(
        `select o.id,o.event_id,o.email,o.attendee,o.amount,o.answers,o.payment_id,t.id ticket,t.status,case when o.state='Pending' and o.created<=now()-interval '15 minutes' then 'Expired' else o.state end state from orders o join events e on e.id=o.event_id left join tickets t on t.order_id=o.id where ${work ? "($1 or exists(select from managers where club=e.club and email=$2))" : "o.email=$2 and $1"} order by o.created desc`,
        [work ? user.admin : true, user.email],
      )
    : [];
  const managers =
    work && user.admin ? await query("select * from managers") : [];
  return {
    events: events.map((row) => ({ ...row, date: row.day })),
    user,
    clubs,
    bookings,
    managers,
    now: new Date(Date.now() + 19800000).toISOString().slice(0, 19),
    today: today(),
    pay: demo
      ? "Demo"
      : process.env.PAYU_KEY &&
          process.env.PAYU_SALT &&
          process.env.SITE_URL?.startsWith("https://")
        ? process.env.PAYU_MODE === "live"
          ? "PayU"
          : "PayU Test"
        : "Disabled",
  };
}
