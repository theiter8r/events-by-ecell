import {
  deadlineLabel,
  ownProblem,
  trackLabel,
  tracks,
} from "../../singularity-hack/rules";

export type Contact = {
  team: string;
  leader: string;
  email: string;
  state: string | null;
  subject: string | null;
};
const site = "https://events.singularityhack.in";
const font = "font-family:Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;";
const table =
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const divider = `<tr><td style="padding:36px 28px 0"><div style="border-top:2px dashed #e3e6ec;font-size:0;line-height:0">&nbsp;</div></td></tr>`;
const trackList = tracks
  .map(
    (track) =>
      `<span style="display:inline-block;margin:4px 2px;padding:9px 15px;border:1px solid #dfe4ee;border-radius:99px;background:#f7f9fc;font-size:14px;line-height:19px;color:#1b2130">${trackLabel(track).replaceAll("&", "&amp;")}</span>`,
  )
  .join("\n");
const notes = [
  [
    "Add your UPI reference.",
    "Enter the correct 12-digit UPI transaction ID or reference number in the form. We need it to verify your payment.",
  ],
  [
    "Keep your team size.",
    "You may swap or replace members, but you cannot add or remove places.",
  ],
  [
    "Join the WhatsApp group.",
    "Once payment is verified, we’ll add your team leader to the Finalists group. They can then add the rest of the team.",
  ],
  [
    "Watch for Builderbase.",
    "Please wait for an email from Builderbase with your next steps. No ticket will be issued for Singularity 2.0 from this platform.",
  ],
]
  .map(
    ([title, text]) =>
      `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#667085"><strong style="color:#0c111d">${title}</strong> ${text}</p>`,
  )
  .join("\n");
export const initial = {
  subject: "Singularity 2.0 • Confirm your spot by 2 January",
  html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Singularity 2.0</title></head>
<body style="margin:0;padding:0;background:#f3f5f9" bgcolor="#f3f5f9">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#f3f5f9">{{team}} is in the finals. Confirm your spot by ${deadlineLabel}.</div>
${table} bgcolor="#f3f5f9" style="background:#f3f5f9"><tr><td align="center" style="padding:28px 12px">
${table} bgcolor="#ffffff" style="max-width:600px;background:#ffffff;border-radius:22px;overflow:hidden;word-break:break-word">

<tr><td style="font-size:0;line-height:0"><img src="${site}/email/finalists.jpg" width="600" alt="Singularity 2.0" style="${font}display:block;width:100%;height:auto;border:0;border-radius:22px 22px 0 0;font-size:34px;line-height:60px;font-weight:700;text-align:center;color:#0c111d"></td></tr>

<tr><td align="center" style="${font}padding:26px 28px 0;font-size:16px;line-height:26px;color:#667085">
<h1 style="margin:0 0 12px;font-size:27px;line-height:35px;letter-spacing:-.6px;font-weight:700;color:#0c111d">Congratulations, {{team}}!&nbsp;🎉</h1>
Dear {{leader}}, your team has been selected for Singularity 2.0. Complete your RSVP and payment to secure your spot.
</td></tr>

<tr><td align="center" style="${font}padding:30px 28px 0;font-size:14px;line-height:20px;color:#667085">
Your private team code
<div style="padding-left:12px;font-size:46px;line-height:58px;letter-spacing:12px;font-weight:700;color:#0c111d">{{code}}</div>
</td></tr>

<tr><td align="center" style="padding:18px 28px 0">
${table} style="max-width:360px"><tr><td align="center" bgcolor="#1f3df0" style="background:#1f3df0;background-image:linear-gradient(#3a68f5,#1428e6);border-radius:12px"><a href="${site}/singularity-hack" style="${font}display:block;padding:17px 12px;font-size:16px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none">Open RSVP form</a></td></tr></table>
</td></tr>
<tr><td align="center" style="${font}padding:20px 28px 0;font-size:15px;line-height:24px;color:#667085">Pay <strong style="color:#0c111d">₹1,000 per team</strong> by<br><strong style="color:#0c111d">${deadlineLabel}</strong></td></tr>

${divider}
<tr><td align="center" style="${font}padding:34px 20px 0">
<h2 style="margin:0 0 14px;font-size:19px;line-height:26px;letter-spacing:-.3px;color:#0c111d">Choose your track</h2>
${trackList}
<p style="max-width:420px;margin:16px auto 0;font-size:15px;line-height:24px;color:#667085">${ownProblem}</p>
</td></tr>

${divider}
<tr><td style="${font}padding:34px 28px 0">
<h2 style="margin:0 0 18px;font-size:19px;line-height:26px;letter-spacing:-.3px;text-align:center;color:#0c111d">Before you submit</h2>
${notes}
</td></tr>

${divider}
<tr><td align="center" style="${font}padding:32px 28px 40px;font-size:15px;line-height:24px;color:#667085">
<strong style="color:#0c111d">Need more time?</strong> Tell the organisers before the deadline. Otherwise your spot may go to a waitlisted team.
<p style="margin:26px 0 0">See you at Singularity 2.0!<br><strong style="color:#0c111d">Team Singularity 2.0</strong><br>Organising Committee</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`,
};
export function personalize(
  draft: typeof initial,
  contact: Pick<Contact, "team" | "leader">,
  code = "••••",
) {
  const values: Record<string, string> = {
    team: contact.team,
    leader: contact.leader,
    code,
  };
  const escape = (v: string) =>
    v
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  return {
    subject: draft.subject.replace(
      /{{(team|leader)}}/g,
      (_, key) => values[key],
    ),
    html: draft.html.replace(/{{(team|leader|code)}}/g, (_, key) =>
      escape(values[key]),
    ),
  };
}
