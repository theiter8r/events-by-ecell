"use server";
import { identity } from "../../data";
import { query } from "../../db";
import { createHash } from "node:crypto";
import {
  connected,
  deliver,
  draftSchema,
  enabled,
  message,
  unlock,
} from "./server";
import { personalize, type initial } from "./invitation";

/** Sends a sample to the connected mailbox only, so it works while delivery is locked. */
export async function sendTest(draft: typeof initial) {
  if (!connected() || !(await identity()).admin) return "Locked";
  const parsed = draftSchema.safeParse(draft);
  if (!parsed.success) return "Invalid draft";
  const { subject, html } = personalize(
    parsed.data,
    { team: "Sample Team", leader: "Sample Leader" },
    "0000",
  );
  return deliver(
    message(process.env.SMTP_USER!, { subject: "[Test] " + subject, html }),
  );
}
export async function sendOne(team: string, draft: typeof initial) {
  if (!enabled() || !(await identity()).admin) return "Locked";
  const parsed = draftSchema.safeParse(draft);
  if (!parsed.success || typeof team !== "string") return "Invalid draft";
  const [row] = await query(
    `select c.*,t.original->>0 as leader,t.code_hash from singularity_contacts c join singularity_teams t on t.name=c.team where c.team=$1`,
    [team],
  );
  if (!row) return "Unknown team";
  const { subject, html } = personalize(
    parsed.data,
    row,
    parsed.data.html.includes("{{code}}") ? unlock(row) : "",
  );
  const mail = message(row.email, { subject, html });
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(parsed.data))
    .digest("hex");
  // Reserve before contacting Gmail. Keep ambiguous deliveries blocked across reloads.
  const claimed = await query(
    `insert into singularity_mail(team,fingerprint,subject,state) values ($1,$2,$3,'Sending')
 on conflict(team,fingerprint) do update set state='Sending',updated_at=now() where singularity_mail.state='Rejected' returning team`,
    [team, fingerprint, subject],
  );
  if (!claimed.length) return "Duplicate skipped";
  const state = await deliver(mail);
  await query(
    "update singularity_mail set state=$3,updated_at=now() where team=$1 and fingerprint=$2",
    [team, fingerprint, state],
  );
  return state;
}
