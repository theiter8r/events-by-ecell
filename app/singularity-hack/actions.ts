"use server";
import { reconcileTeam } from "./payment";
import { scrypt, randomUUID } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
import { query, hostedDemo, transaction } from "../db";
import {
  paymentClosed,
  paymentWindow,
  teamNameSchema,
  validate,
  type Team,
} from "./rules";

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
  return readTeam(name, args);
}
async function readTeam(name: string, args: string[]) {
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
      "select original,response,revision,p.state as status,p.method,p.id as reservation, (extract(epoch from p.expires_at)*1000)::float8 as expires from singularity_teams t left join singularity_payments p on p.team=t.name and p.state in ('Pending','Confirmed','Review') where t.name=$1",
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
  const args = await credentials(name, code);
  const team = args && (await readTeam(name, args));
  if (!team) return "Check your team and code.";
  const entry = validate(input, team.original.length);
  if (!entry)
    return "Check the contact details and track. Keep the original team size and enter a different name for each member.";
  if (team.status)
    return "Payment has started. Your track and roster are locked.";
  return writeResponse(args, revision, entry.teamName, entry);
}

export async function renameTeam(
  name: string,
  code: string,
  revision: number,
  value: string,
) {
  const args = await credentials(name, code);
  if (!args || !(await readTeam(name, args))?.response)
    return "Reopen your team to change its name.";
  const result = teamNameSchema.safeParse(value);
  if (!result.success)
    return "Enter a team name with at least one letter or number.";
  return writeResponse(args, revision, result.data);
}

// The registered name is also the code salt and payment key. Only change the public name.
async function writeResponse(
  args: string[],
  revision: number,
  teamName?: string,
  entry?: Team["response"],
) {
  return transaction(async (q) => {
    if (teamName && teamName !== args[0]) {
      // Serialize competing claims for the same name across app instances.
      await q("select pg_advisory_xact_lock(hashtext(lower($1)))", [teamName]);
      const taken = await q(
        "select 1 from singularity_teams where name<>$1 and (lower(name)=lower($2) or lower(response->>'teamName')=lower($2)) limit 1",
        [args[0], teamName],
      );
      if (taken.length)
        return "That team name is already taken. Choose another.";
    }
    // Bind serialized JSON as text so postgres.js does not encode it twice.
    const rows = await q(
      entry
        ? "update singularity_teams set response=$3::text::jsonb,revision=revision+1,updated_at=now() where name=$1 and code_hash=$2 and revision=$4 and not exists(select 1 from singularity_payments where team=$1 and state!='Failed') returning revision"
        : "update singularity_teams set response=jsonb_set(response,'{teamName}',to_jsonb($3::text)),revision=revision+1,updated_at=now() where name=$1 and code_hash=$2 and revision=$4 and response is not null returning revision",
      [...args, entry ? JSON.stringify(entry) : teamName, revision],
    );
    return rows.length
      ? ""
      : "Your team was updated elsewhere. Reopen it to load the latest version.";
  });
}

import { paymentQR } from "./qr";
import { identity } from "../data";
import { revalidatePath } from "next/cache";
export async function payTeam(name: string, code: string, revision: number) {
  if (paymentClosed() || !(await openTeam(name, code))) return null;
  return transaction(async (q) => {
    const [row] = await q(
      "select response,revision,original from singularity_teams where name=$1 for update",
      [name],
    );
    if (
      !row?.response ||
      row.revision !== revision ||
      row.response.members?.length !== row.original.length ||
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
    const reservation = "SH-" + randomUUID();
    const [payment] = await q(
      `insert into singularity_payments(id,team,track,amount,method,expires_at)
       select $1,$2,$3,1000,'manual',least(clock_timestamp()+interval '15 minutes',$4::timestamptz)
       where clock_timestamp() < $4::timestamptz
       returning (extract(epoch from expires_at)*1000)::float8 as expires`,
      [
        reservation,
        name,
        track,
        new Date(paymentWindow.endsAt()).toISOString(),
      ],
    );
    return payment ? { reservation, expires: payment.expires } : null;
  });
}
export async function submitReference(
  name: string,
  code: string,
  reference: string,
) {
  if (typeof reference !== "string" || !/^\d{12}$/.test(reference))
    return "Enter the 12-digit UPI transaction reference.";
  const team = await openTeam(name, code);
  if (!team) return "Check your team and code.";
  if (paymentClosed())
    return "The payment deadline has passed. If you paid, contact the organisers and do not pay again.";
  try {
    const rows = await query(
      "update singularity_payments set state='Review',payment_id=$2 where team=$1 and method='manual' and state='Pending' and clock_timestamp()<least(expires_at,$3::timestamptz) and expires_at is not null returning id",
      [name, reference, new Date(paymentWindow.endsAt()).toISOString()],
    );
    return rows.length
      ? ""
      : "Reservation expired. Contact the organiser if you already paid.";
  } catch {
    return "This transaction reference has already been submitted.";
  }
}
export async function refreshTeam(name: string, code: string) {
  const team = await openTeam(name, code);
  if (team?.status !== "Pending" || team.method === "manual") return team;
  const [legacy] = await query(
    "select id from singularity_payments where team=$1 and method is null and state='Pending'",
    [name],
  );
  if (legacy) await reconcileTeam(legacy.id);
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
  revalidatePath("/manage");
  revalidatePath("/admin");
}
