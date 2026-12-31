import { identity } from "../../data";
import { hostedDemo } from "../../db";
import { teamResponses } from "../responses";
import { trackLabel } from "../rules";
export async function GET() {
  if (hostedDemo || !(await identity()).admin)
    return new Response(null, { status: 403 });
  const teams = await teamResponses();
  const rows = [
    [
      "Team",
      "Registered size",
      "Original roster",
      "Confirmed size",
      "Leader",
      "Phone",
      "Member 2",
      "Member 3",
      "Member 4",
      "Track",
      "Leader email",
      "Payment",
      "Updated",
      "Registered team name",
      "Payment reference",
    ],
    ...teams.map(
      ({ name, original, response: r, status, updated_at, payment_id }) => [
        r?.teamName || name,
        original.length,
        original.join(" | "),
        r?.members.length,
        r?.members[0],
        r?.phone,
        r?.members[1],
        r?.members[2],
        r?.members[3],
        r?.track && trackLabel(r.track),
        r?.email,
        status ?? "Unpaid",
        updated_at,
        name,
        payment_id,
      ],
    ),
  ];
  return new Response(
    rows
      .map((row) =>
        row
          .map(
            (value) =>
              '"' +
              String(value ?? "")
                .replace(/^\s*[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=singularity-hack.csv",
        "Cache-Control": "private, no-store",
      },
    },
  );
}
