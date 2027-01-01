import { query } from "../../db";
import { createHash } from "node:crypto";
import { deliver, draftSchema, message, unlock } from "./server";
import { personalize, type initial } from "./invitation";

// Both recipient queries alias singularity_contacts as c.
export const paymentStatus = `(select p.state from singularity_payments p
  where p.team=c.team and p.state in ('Review','Confirmed')
  order by p.state limit 1)`;

// Called only after admin or scheduled job authorization.
export async function deliverInvitation(
  team: string,
  draft: typeof initial,
  excludePaid = true,
) {
  const parsed = draftSchema.safeParse(draft);
  if (!parsed.success || typeof team !== "string") return "Invalid draft";
  const [row] = await query(
    `select c.*,${paymentStatus} as payment,t.original->>0 as leader,t.code_hash from singularity_contacts c join singularity_teams t on t.name=c.team where c.team=$1`,
    [team],
  );
  if (!row) return "Unknown team";
  if (excludePaid && row.payment) return "Payment skipped";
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
