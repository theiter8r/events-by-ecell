import { hostedDemo } from "../../db";
import { availability } from "../../singularity-hack/listing";
export async function GET() {
  const rows = hostedDemo ? [] : await availability();
  return Response.json(
    Object.fromEntries(rows.map((r) => [r.track, r.remaining])),
    {
      headers: {
        "Cache-Control":
          "public, max-age=0, s-maxage=5, stale-while-revalidate=5",
      },
    },
  );
}
