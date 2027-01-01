import { identity } from "../../data";
import { hostedDemo, query } from "../../db";
import { redirect } from "next/navigation";
import { paymentStatus } from "./delivery";
import Composer from "./composer";
import type { Contact } from "./invitation";
import { connected, enabled } from "./server";
export const maxDuration = 60;
export default async function MailPage() {
  if (hostedDemo || !(await identity()).admin) redirect("/login?next=/admin");
  const contacts =
    await query<Contact>(`select c.team,c.email,${paymentStatus} as payment,t.original->>0 as leader,m.state,m.subject
 from singularity_contacts c join singularity_teams t on t.name=c.team
 left join lateral (select subject,state from singularity_mail where team=c.team order by updated_at desc limit 1) m on true
 order by lower(c.team)`);
  return (
    <Composer
      contacts={contacts}
      sender={connected() ? process.env.SMTP_USER! : ""}
      enabled={enabled()}
    />
  );
}
