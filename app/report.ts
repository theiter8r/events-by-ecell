export type EventRow = {
  id: string;
  name: string;
  club: string;
  date: string;
  capacity: number;
  artwork?: number;
  // Team payments contribute revenue without issuing tickets.
  receipts?: { date: string; amount: number }[];
};
export type Ticket = {
  id: string;
  event_id: string;
  issued: string;
  amount: number;
  status: "Valid" | "Checked in" | "Refunded";
};
export type Data = {
  events: EventRow[];
  tickets: Ticket[];
  today: string;
  demo: boolean;
};
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
export function sample(today: string): Data {
  const names = [
    "Founder’s Summit",
    "Neon Nights",
    "Design Decode",
    "Hack the Future",
    "Pitch Perfect",
    "Battle of Bands",
    "AI Build Day",
    "Creative Jam",
  ];
  const clubs = ["E-Cell", "Music Club", "Design Club", "Tech Club"];
  const events = names.map((name, i) => ({
    name,
    id: String(i),
    club: clubs[i % 4],
    capacity: [600, 500, 300, 400, 250, 350, 300, 150][i],
    date: shift(today, [3, 6, 8, 12, 16, -2, -6, -12][i]),
  }));
  const tickets: Ticket[] = [];
  let seed = 7;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let d = 89; d >= 0; d--) {
    const count = Math.round(
      (d > 29 ? 10 : 17) +
        random() * 18 +
        9 * Math.cos(d * 0.83) +
        (d < 6 ? 12 : 0),
    );
    for (let j = 0; j < count; j++) {
      const i = Math.floor(random() * 8);
      const issued = shift(today, -d);
      if (
        issued > events[i].date ||
        tickets.filter((t) => t.event_id === String(i)).length >=
          events[i].capacity
      )
        continue;
      tickets.push({
        id: "EC-" + (10001 + tickets.length),
        event_id: String(i),
        issued,
        amount: [650, 450, 250, 400, 300, 350, 150, 0][i],
        status:
          random() < 0.04
            ? "Refunded"
            : events[i].date < today && random() < 0.85
              ? "Checked in"
              : "Valid",
      });
    }
  }
  return { events, tickets, today, demo: true };
}
export type Filter = { days: number; club: string; event: string };
export function report(data: Data, f: Filter) {
  const start = shift(data.today, 1 - f.days);
  const events = data.events.filter(
    (e) => (!f.club || e.club === f.club) && (!f.event || e.id === f.event),
  );
  const ids = new Set(events.map((e) => e.id));
  const tickets = data.tickets.filter(
    (t) => ids.has(t.event_id) && t.issued >= start && t.issued <= data.today,
  );
  const valid = tickets.filter((t) => t.status !== "Refunded");
  const revenue = (rows: Ticket[]) =>
    rows.reduce((sum, t) => sum + t.amount, 0);
  const teamRevenue = new Map<string, number>();
  const rows = events.map((e) => {
    let fees = 0;
    for (const { date, amount } of e.receipts ?? []) {
      if (date < start || date > data.today) continue;
      fees += amount;
      teamRevenue.set(date, (teamRevenue.get(date) ?? 0) + amount);
    }
    const sold = valid.filter((t) => t.event_id === e.id);
    return {
      ...e,
      sold: sold.length,
      revenue: revenue(sold) + fees,
      checked: sold.filter((t) => t.status === "Checked in").length,
      booked: data.tickets.filter(
        (t) => t.event_id === e.id && t.status !== "Refunded",
      ).length,
    };
  });
  return {
    start,
    rows,
    tickets,
    valid,
    total: rows.reduce((sum, row) => sum + row.revenue, 0),
    checked: rows.reduce((s, r) => s + r.checked, 0),
    series: Array.from({ length: f.days }, (_, i) => {
      const date = shift(start, i);
      const day = valid.filter((t) => t.issued === date);
      return {
        date,
        revenue: revenue(day) + (teamRevenue.get(date) ?? 0),
        sold: day.length,
      };
    }),
  };
}
