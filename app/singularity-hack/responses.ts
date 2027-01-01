import { identity } from "../data";
import { hostedDemo, query } from "../db";
import type { Team } from "./rules";

export async function teamResponses() {
  if (hostedDemo || !(await identity()).admin)
    throw Error("Admin access required");
  return readResponses();
}

// Callers must authorize the request before reading participant details.
export function readResponses() {
  return query<
    Team & {
      name: string;
      updated_at: string;
      payment_id: string | null;
      amount: number | null;
      payment_track: string | null;
    }
  >(
    `select t.name,t.original,t.response,t.updated_at::text,p.state as status,p.id as reservation,p.payment_id,p.amount,p.track as payment_track
     from singularity_teams t left join singularity_payments p on p.team=t.name
       and (p.state in ('Confirmed','Review') or (p.state='Pending' and (p.method is null or p.expires_at>now())))
     order by t.response is null, lower(coalesce(t.response->>'teamName', t.name))`,
  );
}
