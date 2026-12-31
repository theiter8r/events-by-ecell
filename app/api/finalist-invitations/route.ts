import { timingSafeEqual } from "node:crypto";
import { query } from "../../db";
import { enabled } from "../../admin/email/server";
import { initial } from "../../admin/email/invitation";
import { deliverInvitation } from "../../admin/email/delivery";

export const maxDuration = 60;
const start = Date.parse("2026-12-31T23:11:00+05:30");
const end = start + 30 * 60_000;

function authorized(req: Request) {
  const key = process.env.FINALIST_JOB_KEY;
  if (!key) return false;
  const expected = Buffer.from("Bearer " + key);
  const supplied = Buffer.from(req.headers.get("authorization") || "");
  return (
    supplied.length === expected.length && timingSafeEqual(expected, supplied)
  );
}

async function roster() {
  return query<{ team: string; state: string | null }>(`select c.team, m.state
    from singularity_contacts c left join lateral (
      select state from singularity_mail where team=c.team order by updated_at desc limit 1
    ) m on true order by c.team`);
}

export async function GET(req: Request) {
  if (!authorized(req)) return new Response(null, { status: 403 });
  const rows = await roster();
  return Response.json(
    {
      enabled: enabled(),
      start: new Date(start),
      total: rows.length,
      remaining: rows.filter((r) => !r.state).length,
      sent: rows.filter((r) => r.state === "Sent").length,
      unresolved: rows.filter((r) => r.state && r.state !== "Sent").length,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  if (!authorized(req) || !enabled())
    return new Response(null, { status: 403 });
  if (Date.now() < start || Date.now() >= end)
    return new Response(null, { status: 409 });
  const rows = await roster();
  if (rows.length !== 65) return new Response(null, { status: 409 });
  // A scheduled run never retries a team with an existing delivery record.
  const batch = rows.filter((r) => !r.state).slice(0, 4);
  const results = [];
  for (const { team } of batch) {
    const state = await deliverInvitation(team, initial);
    results.push(state);
    if (state !== "Sent" && state !== "Duplicate skipped") break;
  }
  return Response.json({ results });
}
