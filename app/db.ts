import postgres from "postgres";
import certificate from "./supabase-ca.json";
import type { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { sample } from "./report";
export const demo = !process.env.DATABASE_URL;
export const hostedDemo = demo && !!process.env.VERCEL;
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const sql = demo
  ? null
  : postgres(process.env.DATABASE_URL!, {
      prepare: false,
      max: 3,
      ...(new URL(process.env.DATABASE_URL!).hostname.endsWith(
        ".pooler.supabase.com",
      )
        ? { ssl: { ca: certificate.ca, rejectUnauthorized: true } }
        : {}),
    });
type Query = <T = any>(statement: string, params?: any[]) => Promise<T[]>;
const globals = globalThis as typeof globalThis & { ecell?: Promise<PGlite> };
const descriptions = [
  "Meet founders, hear the stories behind their first customers and join a live pitch clinic.",
  "An evening of independent music, live bands and a closing DJ set under the stars.",
  "Explore typography, colour and composition in a hands-on poster design studio. Bring your laptop.",
  "Form a team, build a prototype and present it to our community of engineers.",
  "Bring an idea for a three-minute pitch and get feedback from founders.",
];

const prices = [650, 450, 0, 400, 300, 350, 150, 0];
const venues = [
  "Main Auditorium",
  "Open Air Theatre",
  "Design Studio",
  "Innovation Lab",
];
const questions: import("./models").Question[] = [
  {
    label: "What brings you to the summit?",
    kind: "Choice",
    options: "Networking, Pitching, Learning",
    required: true,
    newStep: true,
  },
  {
    label: "What would you like to ask the founders?",
    kind: "Paragraph",
    options: "",
    required: false,
    newStep: true,
  },
];
export function demoSite(
  user: import("./models").User,
  work: boolean,
): import("./models").Site {
  const day = today();
  const data = sample(day);
  const events = data.events.map((e, i) => ({
    ...e,
    published: true,
    starts: "18:00",
    price: prices[i],
    venue: venues[i % 4],
    description: descriptions[i % 5],
    artwork: i % 4,
    questions: i === 0 ? questions : [],
    remaining:
      e.capacity -
      data.tickets.filter((t) => t.event_id === e.id && t.status !== "Refunded")
        .length,
  }));
  const clubs = Array.from(new Set(events.map((e) => e.club)), (name) => ({
    name,
    description: "Explore events from " + name + ".",
  }));
  const ids = new Set(
    events
      .filter((e) => user.admin || user.clubs.includes(e.club))
      .map((e) => e.id),
  );
  const bookings = work
    ? data.tickets
        .filter((t) => ids.has(t.event_id))
        .reverse()
        .map((t) => ({
          id: "sample-" + t.id,
          event_id: t.event_id,
          email: t.id + "@example.test",
          attendee: "Demo " + t.id,
          answers: {},
          amount: t.amount,
          state: "Confirmed",
          ticket: t.id,
          status: t.status,
          payment_id: "",
        }))
    : [];
  return {
    clubs,
    events,
    bookings,
    user,
    managers: [],
    now: new Date(Date.now() + 19800000).toISOString().slice(0, 19),
    today: day,
    pay: "Disabled",
    readOnly: true,
  };
}
async function setup() {
  if (process.env.VERCEL || process.env.SUPABASE_URL || process.env.PAYU_KEY)
    throw Error("Configure DATABASE_URL before deployment");
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create role service_role;" +
      (await readFile("schema.sql", "utf8")),
  );
  const roster = await readFile("private/teams.sql", "utf8").catch(() =>
    readFile("singularity.sql", "utf8"),
  );
  await db.exec(await readFile("singularity.sql", "utf8"));
  await db.exec(roster);
  await db.exec(await readFile("mail.sql", "utf8"));
  const { events, tickets } = sample(today());
  for (const [i, e] of events.entries()) {
    await db.query(
      "insert into clubs(name,description) values ($1,$2) on conflict do nothing",
      [
        e.club,
        "A campus community for " +
          ["entrepreneurs", "musicians", "designers", "developers"][i % 4] +
          ".",
      ],
    );
    await db.query(
      "insert into events(id,name,club,date,capacity,price,venue,description,artwork,published) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,true)",
      [
        e.id,
        e.name,
        e.club,
        e.date,
        e.capacity,
        prices[i],
        venues[i % 4],
        descriptions[i % 5],
        i % 4,
      ],
    );
  }
  await db.query(
    "insert into managers values ('manager@example.test','E-Cell')",
  );
  await db.query(
    "insert into tickets(id,event_id,issued,amount,status) select id,event_id,issued,amount,status from jsonb_populate_recordset(null::tickets,$1)",
    [JSON.stringify(tickets)],
  );
  await db.exec(`
    insert into orders(id,event_id,email,attendee,phone,amount,answers,state)
    select 'sample-'||id,event_id,id||'@example.test','Demo '||id,'',amount,'{}','Confirmed' from tickets;
    update tickets set order_id='sample-'||id;`);
  await db.query("update events set questions=$1 where id='0'", [
    JSON.stringify(questions),
  ]);
  return db;
}
export async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  if (sql)
    return (await sql.begin(async (tx) =>
      fn((s, p = []) => tx.unsafe(s, p) as any),
    )) as T;
  const db = await (globals.ecell ??= setup());
  return db.transaction(async (tx) =>
    fn(async (s, p = []) => (await tx.query<any>(s, p)).rows),
  );
}
export const query: Query = (s, p = []) =>
  sql ? (sql.unsafe(s, p) as any) : transaction((q) => q(s, p));
export const occupancy = `(select count(*) from tickets t where t.event_id=e.id and t.status!='Refunded')+(select count(*) from orders o where o.event_id=e.id and o.state='Pending' and o.created>now()-interval '15 minutes')`;
