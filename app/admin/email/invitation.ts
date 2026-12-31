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
const font = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
const colours = ["#f2f23c", "#4ae69f", "#ff8a1f", "#f9323f"];
const trackRows = tracks
  .map(
    (track, i) =>
      `<tr><td width="4" bgcolor="${colours[i]}" style="width:4px;border-radius:4px;font-size:0">&nbsp;</td><td style="${font}padding:9px 0 9px 14px;font-size:16px;line-height:22px;color:#ffffff">${trackLabel(track).replaceAll("&", "&amp;")}</td></tr><tr><td colspan="2" height="8" style="height:8px;font-size:0;line-height:8px">&nbsp;</td></tr>`,
  )
  .join("\n");
const notes = [
  [
    "Pay, then add your reference",
    "Enter the correct 12-digit UPI transaction ID or reference number in the form. We need it to verify your payment.",
  ],
  [
    "Team size stays the same",
    "You may swap or replace members, but you cannot add or remove places.",
  ],
  [
    "Finalists WhatsApp group",
    "Once payment is verified, we’ll add your team leader. They can then add the rest of the team.",
  ],
  [
    "Need more time?",
    "Tell the organisers before the deadline. Otherwise your spot may go to a waitlisted team.",
  ],
  [
    "What happens next",
    "Please wait for an email from Builderbase with your next steps. No ticket will be issued for Singularity 2.0 from this platform.",
  ],
]
  .map(
    ([title, text]) =>
      `<tr><td style="${font}padding:18px 0;border-top:1px solid #26252e;font-size:15px;line-height:23px;color:#a9a8b4"><strong style="display:block;font-size:16px;color:#ffffff;margin-bottom:3px">${title}</strong>${text}</td></tr>`,
  )
  .join("\n");
export const initial = {
  subject: "Singularity 2.0 • Confirm your spot by 2 January",
  html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Singularity 2.0</title></head>
<body style="margin:0;padding:0;background:#06050a" bgcolor="#06050a">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#06050a">{{team}} is in the finals. Confirm your spot by ${deadlineLabel}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#06050a" style="background:#06050a"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;word-break:break-word">

<tr><td style="${font}padding:36px 24px 0;font-size:12px;letter-spacing:3px;color:#a9a8b4">E-CELL &nbsp;/&nbsp; FINALISTS</td></tr>
<tr><td style="${font}padding:22px 24px 0">
<h1 style="margin:0;font-size:60px;line-height:58px;letter-spacing:-3px;font-weight:700;color:#ffffff">Singularity<br>2.0</h1>
</td></tr>
<tr><td style="font-size:0;line-height:0"><img src="${site}/email/hero.jpg" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>

<tr><td style="${font}padding:36px 24px 0;font-size:17px;line-height:27px;color:#c9c8d2">
Dear {{leader}},
<h2 style="margin:12px 0 14px;font-size:32px;line-height:37px;letter-spacing:-1px;color:#ffffff">Congratulations, {{team}}! 🎉</h2>
Your team has been selected for Singularity 2.0. Complete your RSVP and payment to secure your spot.
</td></tr>

<tr><td style="padding:28px 24px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#131219" style="background:#131219;border:1px solid #2b2a34;border-radius:20px"><tr><td style="${font}padding:26px 24px;color:#a9a8b4;font-size:14px;line-height:21px">
Registered team<br><strong style="font-size:20px;line-height:28px;color:#ffffff">{{team}}</strong>
<div style="height:18px;line-height:18px;font-size:0">&nbsp;</div>
Private team code<br><strong style="font-size:42px;line-height:50px;letter-spacing:10px;color:#f2f23c">{{code}}</strong>
<div style="height:20px;line-height:20px;font-size:0">&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#f2f23c" style="background:#f2f23c;border-radius:14px"><a href="${site}/singularity-hack" style="${font}display:block;padding:17px 12px;font-size:17px;line-height:22px;font-weight:700;color:#06050a;text-decoration:none">Open RSVP form &rarr;</a></td></tr></table>
<div style="padding-top:14px;font-size:13px;line-height:19px">Keep this code within your team.</div>
</td></tr></table>
</td></tr>

<tr><td style="padding:26px 24px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="36%" valign="top" style="${font}font-size:14px;line-height:21px;color:#a9a8b4">Team fee<br><strong style="font-size:22px;line-height:30px;color:#ffffff">₹1,000</strong></td>
<td valign="top" style="${font}font-size:14px;line-height:21px;color:#a9a8b4">Pay by<br><strong style="font-size:18px;line-height:30px;color:#4ae69f">${deadlineLabel}</strong></td>
</tr></table>
</td></tr>

<tr><td style="${font}padding:44px 24px 0">
<h2 style="margin:0 0 18px;font-size:25px;line-height:31px;letter-spacing:-.6px;color:#ffffff">Choose your track</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${trackRows}
</table>
<p style="margin:12px 0 0;font-size:16px;line-height:25px;color:#c9c8d2">${ownProblem}</p>
</td></tr>

<tr><td style="${font}padding:44px 24px 0">
<h2 style="margin:0 0 18px;font-size:25px;line-height:31px;letter-spacing:-.6px;color:#ffffff">Good to know</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${notes}
</table>
</td></tr>

<tr><td style="${font}padding:26px 24px 48px;border-top:1px solid #26252e;font-size:16px;line-height:25px;color:#c9c8d2">See you at Singularity 2.0!<br><strong style="color:#ffffff">Team Singularity 2.0</strong><br>Organising Committee</td></tr>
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
