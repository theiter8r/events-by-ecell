import { hostedDemo, query } from "../db";
import { identity } from "../data";
import { reviewPayment } from "./actions";
import Form from "./form";
import "./style.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Singularity Hack · Team confirmation",
  robots: { index: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const practice = (await searchParams).demo === "1";
  if (hostedDemo && !practice)
    return <p>Team confirmation is unavailable in demo mode.</p>;
  const admin = !practice && (await identity()).admin;
  const teams = practice
    ? [{ name: "Demo Team", size: 4 }]
    : await query<{ name: string; size: number }>(
        "select name,jsonb_array_length(original) as size from singularity_teams order by lower(name)",
      );
  const reviews = admin
    ? await query(
        "select id,team,track,payment_id from singularity_payments where method='manual' and state='Review' order by created",
      )
    : [];
  return (
    <main className="sh">
      <section>
        <header>
          <small>E-CELL　 /　 {practice ? "DEMO" : "FINALISTS"}</small>
          <h1>Singularity Hack</h1>
          <p>Team confirmation</p>
        </header>
        <Form
          key={String(practice)}
          practice={practice}
          ready={!!process.env.DATABASE_URL}
          teams={teams}
        />
        {admin && (
          <section>
            <h2>Payment review</h2>
            <p>
              Verify ₹1,000 in the receiving account against the reference
              before confirming. Rejection releases the spot.
            </p>
            {reviews.map((r) => (
              <form key={r.id} action={reviewPayment}>
                <p>
                  {r.team} · {r.track} · UPI reference: {r.payment_id}
                </p>
                <input type="hidden" name="id" value={r.id} />
                <button name="decision" value="Confirmed">
                  Confirm received ₹1,000
                </button>
                <button name="decision" value="Failed">
                  Reject payment
                </button>
              </form>
            ))}
          </section>
        )}
        {admin && (
          <a className="export" href="/singularity-hack/responses">
            Download team responses ↓
          </a>
        )}
      </section>
    </main>
  );
}
