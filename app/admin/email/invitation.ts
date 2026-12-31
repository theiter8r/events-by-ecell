import palette from "../../palette.json";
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
const { "--cream": cream, "--blue": blue } = palette;
const dots = [palette["--orange"], palette["--teal"], blue, palette["--pink"]];
const table =
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const divider = `<tr><td style="padding:24px 26px 0"><div style="border-top:1px solid #eaeaea;font-size:0;line-height:0">&nbsp;</div></td></tr>`;
const trackList = tracks
  .map(
    (track, i) =>
      `<span style="display:inline-block;margin:3px 2px 3px 0;padding:7px 10px;border:1px solid #e2e2df;border-radius:99px;background:#ffffff;font-size:14px;line-height:19px;color:#161616"><span style="color:${dots[i]}">&#9679;</span>&nbsp; ${trackLabel(track).replaceAll("&", "&amp;")}</span>`,
  )
  .join("\n");
const notes = [
  [
    "Payment proof.",
    "Enter your 12-digit UPI transaction ID or reference number so we can verify your payment.",
  ],
  [
    "Team size.",
    "You can replace members. Your total team size must stay the same.",
  ],
  [
    "Finalists WhatsApp group.",
    "After verification, we’ll add your team leader. They can then add their teammates.",
  ],
  [
    "Next steps.",
    "Please wait for an email from Builderbase with your next steps. No ticket will be issued for Singularity 2.0 from this platform.",
  ],
]
  .map(
    ([title, text]) =>
      `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#5f5f69"><strong style="color:#161616">${title}</strong> ${text}</p>`,
  )
  .join("\n");
export const initial = {
  subject: "Singularity 2.0 • Confirm your spot by 2 January",
  html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Singularity 2.0</title></head>
<body style="margin:0;padding:0;background:#ededed" bgcolor="#ededed">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#ededed">{{team}} made the top 65. Confirm your spot by ${deadlineLabel}.</div>
${table} bgcolor="#ededed"><tr><td align="center" style="padding:24px 8px">
${table} bgcolor="#ffffff" style="max-width:540px;background:#ffffff;border-radius:32px;word-break:break-word">
<tr><td style="padding:9px 9px 0;font-size:0;line-height:0"><img src="${site}/email/canopy.jpg" width="522" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:24px 24px 0 0"></td></tr>
<tr><td align="left" style="${font}padding:0 26px;font-size:16px;line-height:24px;color:#505054">
<img src="${site}/email/singularity.png" alt="Singularity 2.0" width="170" style="display:block;width:170px;max-width:100%;height:auto;border:0;color:#111111">
<h1 style="margin:16px 0 10px;font-size:27px;line-height:32px;letter-spacing:-.9px;font-weight:600;color:#101010">You’re in the finals!</h1>
Congratulations, {{leader}}! <strong style="color:#161616">{{team}}</strong> is one of 65 teams selected from 1,100+ participants. Use your code to confirm your spot at Singularity 2.0.
</td></tr>
<tr><td style="padding:20px 26px 0">
${table} style="border:1px solid #e4e4e4;border-radius:15px"><tr>
<td align="left" style="${font}padding:16px 4px 16px 15px;font-size:15px;line-height:20px;color:#121212"><strong>Team code</strong><br><span style="font-size:13px;color:#67676c">Keep this private</span></td>
<td align="right" style="${font}padding:12px 14px 12px 4px"><span style="display:inline-block;background:${cream};padding:9px 12px 9px 16px;border-radius:40px;font-size:22px;line-height:26px;letter-spacing:4px;font-weight:700;color:#111111">{{code}}</span></td>
</tr></table>
</td></tr>
<tr><td align="left" style="${font}padding:18px 26px 14px;font-size:15px;line-height:23px;color:#505054">
<strong style="color:#111111">₹1,000 per team</strong><br>Pay by ${deadlineLabel.replace("11:59 PM IST", "11:59&nbsp;PM&nbsp;IST")}.
</td></tr>
<tr><td style="padding:0 26px">
${table}><tr><td align="center" bgcolor="#101010" style="background:#101010;border-radius:50px"><a href="${site}/singularity-hack" style="${font}display:block;padding:16px 10px;font-size:16px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none">Open RSVP form &nbsp;→</a></td></tr></table>
</td></tr>
<tr><td align="left" style="${font}padding:14px 26px 0;font-size:14px;line-height:21px;color:#606065">
<strong style="color:#161616">Need more time?</strong> Contact the organisers before the deadline or your spot may go to a waitlisted team.
</td></tr>
${divider}
<tr><td align="left" style="${font}padding:22px 26px 0">
<h2 style="margin:0 0 10px;font-size:19px;line-height:26px;letter-spacing:-.4px;color:#161616">Choose your track</h2>
${trackList}
<p style="margin:12px 0 0;font-size:15px;line-height:23px;color:#505054">${ownProblem}</p>
</td></tr>
${divider}
<tr><td align="left" style="${font}padding:22px 26px 0">
<h2 style="margin:0 0 14px;font-size:19px;line-height:26px;letter-spacing:-.4px;color:#161616">What to know</h2>
${notes}
</td></tr>
<tr><td align="left" style="${font}padding:4px 26px 30px;font-size:15px;line-height:23px;color:#505054">
<a href="https://singularityhack.in/leaderboard" style="color:${blue};font-weight:600;text-decoration:underline">Get your team card on the leaderboard ↗</a>
<p style="margin:24px 0 0">See you at Singularity 2.0!<br><strong style="color:#161616">Shubham</strong> · Organising Committee</p>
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
