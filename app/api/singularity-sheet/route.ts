import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { decidePayment } from "../../singularity-hack/payment";
import { readResponses } from "../../singularity-hack/responses";
import { trackLabel } from "../../singularity-hack/rules";

const decision = z.object({
  id: z.string().min(1).max(100),
  state: z.enum(["Confirmed", "Failed"]),
});

function authorized(req: Request) {
  const key = process.env.SHEET_SYNC_KEY;
  if (!key || key.length < 32) return false;
  const expected = Buffer.from("Bearer " + key);
  const supplied = Buffer.from(req.headers.get("authorization") || "");
  return (
    supplied.length === expected.length && timingSafeEqual(expected, supplied)
  );
}

// Column order must match HEADERS in scripts/singularity-sheet.gs.
export async function GET(req: Request) {
  if (!authorized(req)) return new Response(null, { status: 403 });
  const teams = await readResponses();
  return Response.json(
    {
      rows: teams.map((t) => {
        const track = t.payment_track || t.response?.track;
        return [
          t.status || "Unpaid",
          t.response?.teamName || t.name,
          track ? trackLabel(track) : "",
          t.response?.members?.[0] || "",
          t.response?.phone || "",
          t.payment_id || "",
          t.amount ? String(t.amount) : "",
          t.name,
          t.reservation || "",
        ];
      }),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response(null, { status: 403 });
  const input = decision.safeParse(await req.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const { id, state } = input.data;
  if (!(await decidePayment(id, state, "Google Sheet")))
    return Response.json(
      { error: "Only payments in Review can be changed." },
      { status: 409 },
    );
  return Response.json({ state });
}
