"use server";
import { identity } from "../../data";
import { deliverInvitation } from "./delivery";
import { connected, deliver, draftSchema, enabled, message } from "./server";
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
export async function sendOne(
  team: string,
  draft: typeof initial,
  excludePaid = true,
) {
  if (!enabled() || !(await identity()).admin) return "Locked";
  return deliverInvitation(team, draft, excludePaid !== false);
}
