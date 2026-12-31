import { identity } from "../../data";
import { hostedDemo, query } from "../../db";
import { redirect } from "next/navigation";
import Composer from "./composer";
import type { Contact } from "./invitation";
import { enabled } from "./server";
export default async function MailPage() {
  if (hostedDemo || !(await identity()).admin) redirect("/login?next=/admin");
  const contacts =
    await query<Contact>(`select c.team,c.email,t.original->>0 as leader,m.state,m.subject
 from singularity_contacts c join singularity_teams t on t.name=c.team
 left join lateral (select subject,state from singularity_mail where team=c.team order by updated_at desc limit 1) m on true
 order by lower(c.team)`);
  return (
    <Composer
      contacts={contacts}
      clientId={process.env.GOOGLE_CLIENT_ID || ""}
      enabled={enabled()}
    />
  );
}
