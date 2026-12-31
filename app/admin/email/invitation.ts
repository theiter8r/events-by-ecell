import {
  deadlineLabel,
  ownProblem,
  tracks,
} from "../../singularity-hack/rules";

export type Contact = {
  team: string;
  leader: string;
  email: string;
  state: string | null;
  subject: string | null;
};
export const initial = {
  subject: "Singularity 2.0 • Confirm your spot by 2 January",
  html: `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#eeefe9;padding:16px 8px;font:16px/1.55 Arial,sans-serif;color:#202123">
<div style="max-width:580px;margin:auto;background:white;border-radius:18px;overflow:hidden">
<div style="background:#16151e;color:#e1f6bb;padding:30px 24px">
<strong style="font-size:12px;letter-spacing:3px">E-CELL &nbsp; / &nbsp; FINALISTS</strong>
<h1 style="font-size:32px;letter-spacing:-1px;margin:12px 0 0;color:white">Singularity 2.0</h1>
</div>
<div style="padding:24px">
Dear {{leader}},
<h2 style="margin:10px 0">Congratulations, {{team}}! 🎉</h2>
Your team has been selected for Singularity 2.0. Complete your RSVP and pay ₹1,000 per team by <strong>${deadlineLabel}</strong> to secure your spot.
<div style="margin:22px 0;padding:20px;border-radius:12px;background:#edf5df">
Registered team &nbsp; <strong>{{team}}</strong><br>
Private team code &nbsp; <strong style="letter-spacing:3px">{{code}}</strong><br>
<a href="https://events.singularityhack.in/singularity-hack" style="display:inline-block;background:#17171a;color:white;padding:12px 20px;border-radius:8px;text-decoration:none;margin-top:16px">Open RSVP form →</a>
</div>
<p><b>Choose your track.</b> ${tracks.join(", ").replaceAll("&", "&amp;")}. ${ownProblem}</p>
<p><b>Need more time?</b> Let the organisers know before the deadline. Otherwise your spot may go to a waitlisted team.</p>
<p><b>Team size stays the same.</b> You may replace members, but you cannot add or remove places.</p>
<p><b>Payment verification.</b> Enter the correct 12-digit UPI transaction ID or reference number in the form.</p>
<p><b>Finalists WhatsApp group.</b> Once payment is verified, we’ll add your team leader to the group. They can then add the rest of the team.</p>
<p>Please wait for an email from Builderbase with your next steps. No ticket will be issued for Singularity 2.0 from this platform.</p>
See you at Singularity 2.0!<br><b>Team Singularity 2.0</b><br>Organising Committee
</div></div></body></html>`,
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
