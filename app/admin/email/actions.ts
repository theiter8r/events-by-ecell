"use server";
import { identity } from "../../data";
import { query } from "../../db";
import { createHash } from "node:crypto";
import { draftSchema, enabled, message, unlock } from "./server";
import { personalize, type initial } from "./invitation";

export async function sendOne(
  team: string,
  draft: typeof initial,
  token: string,
) {
  if (!enabled() || !(await identity()).admin) return "Locked";
  const parsed = draftSchema.safeParse(draft);
  if (
    !parsed.success ||
    typeof token !== "string" ||
    !token ||
    typeof team !== "string"
  )
    return "Invalid draft or session";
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
  const raw = message(row.email, { subject, html });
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
  let state = "Check Gmail";
  try {
    const result = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
        signal: AbortSignal.timeout(15000),
        redirect: "error",
      },
    );
    if (result.ok) state = "Sent";
    else if ([400, 401, 403, 429].includes(result.status)) state = "Rejected";
  } catch {
    /* Gmail may have accepted the message before a timeout. */
  }
  await query(
    "update singularity_mail set state=$3,updated_at=now() where team=$1 and fingerprint=$2",
    [team, fingerprint, state],
  );
  return state;
}
