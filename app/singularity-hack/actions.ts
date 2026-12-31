"use server";
import { scrypt, randomUUID } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
import { query, hostedDemo, transaction } from "../db";
import { validate, type Team } from "./rules";

async function credentials(name: string, code: string) {
  if (
    hostedDemo ||
    typeof name !== "string" ||
    name.length > 120 ||
    typeof code !== "string" ||
    !/^\d{4}$/.test(code)
  )
    return;
  return [name, ((await derive(code, name, 32)) as Buffer).toString("hex")];
}
export async function openTeam(
  name: string,
  code: string,
): Promise<Team | null> {
  const args = await credentials(name, code);
  if (!args) return null;
  // Serialize attempts for a team across all Vercel instances.
  return transaction(async (q) => {
    const [attempt] = await q(
      "select code_hash=$2 as matched, failed_codes from singularity_teams where name=$1 and (retry_after is null or retry_after<=now()) for update",
      args,
    );
    if (!attempt) return null;
    if (!attempt.matched) {
      await q(
        `update singularity_teams set
        retry_after=case when failed_codes>=4 then now()+interval '15 minutes' end,
        failed_codes=(failed_codes+1)%5 where name=$1`,
        [name],
      );
      return null;
    }
    if (attempt.failed_codes)
      await q(
        "update singularity_teams set failed_codes=0,retry_after=null where name=$1",
        [name],
      );
    await q(
      "update singularity_payments set state='Failed' where team=$1 and method='manual' and state='Pending' and expires_at<=now()",
      [name],
    );
    const [team] = await q<Team>(
      "select original,response,revision,(select state from singularity_payments where team=name and state!='Failed' order by (state='Confirmed') desc limit 1) as status from singularity_teams where name=$1",
      [name],
    );
    return team ?? null;
  });
}
export async function saveTeam(
  name: string,
  code: string,
  revision: number,
  input: unknown,
) {
  const team = await openTeam(name, code);
  if (!team) return "Check your team and code.";
  const entry = validate(input, team.original.length);
  if (!entry)
    return "Check the phone, track and roster. Each participant must have a distinct name.";
  if (team.status)
    return "Payment has started. Your track and roster are locked.";
  if (team.revision === revision) {
    const rows = await query(
      "update singularity_teams set response=$3::jsonb,revision=revision+1,updated_at=now() where name=$1 and code_hash=$2 and revision=$4 and not exists(select 1 from singularity_payments where team=$1 and state!='Failed') returning revision",
      [...(await credentials(name, code))!, JSON.stringify(entry), revision],
    );
    if (rows.length) return "";
  }
  return "The roster was updated elsewhere. Reopen your team to load the latest version.";
}

import { paymentQR } from "./qr";
import { identity } from "../data";
import { revalidatePath } from "next/cache";
export async function availability() {
  if (hostedDemo) return [];
  return query<{ track: string; remaining: number }>(
    "select t.track, (20-count(p.id))::int remaining from singularity_tracks t left join singularity_payments p on p.track=t.track and (p.state in ('Confirmed','Review') or (p.state='Pending' and (p.method is null or p.expires_at>now()))) group by t.track",
  );
}
export async function payTeam(name: string, code: string, revision: number) {
  if (!(await openTeam(name, code))) return null;
  return transaction(async (q) => {
    const [row] = await q(
      "select response,revision from singularity_teams where name=$1 for update",
      [name],
    );
    if (
      !row?.response ||
      row.revision !== revision ||
      !paymentQR[row.response.track]
    )
      return null;
    const track = row.response.track;
    await q("select track from singularity_tracks where track=$1 for update", [
      track,
    ]);
    await q(
      "update singularity_payments set state='Failed' where method='manual' and state='Pending' and expires_at<=now() and track=$1",
      [track],
    );
    if (
      (
        await q(
          "select id from singularity_payments where team=$1 and state!='Failed'",
          [name],
        )
      ).length
    )
      return null;
    const [count] = await q(
      "select count(*)::int n from singularity_payments where track=$1 and state!='Failed'",
      [track],
    );
    if (count.n >= 20) return null;
    await q(
      "insert into singularity_payments(id,team,track,amount,method,expires_at) values($1,$2,$3,1000,'manual',now()+interval '15 minutes')",
      ["SH-" + randomUUID(), name, track],
    );
    return true;
  });
}
export async function submitReference(
  name: string,
  code: string,
  reference: string,
) {
  if (!/^\d{12}$/.test(reference) || !(await openTeam(name, code)))
    return "Enter the 12-digit UPI transaction reference.";
  try {
    const rows = await query(
      "update singularity_payments set state='Review',payment_id=$2 where team=$1 and method='manual' and state='Pending' and expires_at>now() returning id",
      [name, reference],
    );
    return rows.length
      ? ""
      : "Reservation expired. Contact the organiser if you already paid.";
  } catch {
    return "This transaction reference has already been submitted.";
  }
}
export async function refreshTeam(name: string, code: string) {
  if (!(await openTeam(name, code))) return null;
  await query(
    "update singularity_payments set state='Failed' where team=$1 and method='manual' and state='Pending' and expires_at<=now()",
    [name],
  );
  return openTeam(name, code);
}
export async function reviewPayment(data: FormData) {
  if (hostedDemo || !(await identity()).admin)
    throw Error("Admin access required");
  const state = data.get("decision");
  if (state !== "Confirmed" && state !== "Failed")
    throw Error("Invalid decision");
  await query(
    "update singularity_payments set state=$2,reviewed_by=$3,reviewed_at=now() where id=$1 and method='manual' and state='Review'",
    [String(data.get("id")), state, (await identity()).email],
  );
  revalidatePath("/singularity-hack");
}
