import { identity } from "../data";
import { hostedDemo, query } from "../db";
import { reviewPayment } from "./actions";
import { trackLabel } from "./rules";

export default async function PaymentReview() {
  if (hostedDemo || !(await identity()).admin) return null;
  const reviews = await query(
    `select p.id,p.team,p.track,p.amount,p.payment_id,t.response->>'teamName' as display_name
       from singularity_payments p join singularity_teams t on t.name=p.team
       where p.method='manual' and p.state='Review' order by p.created`,
  );
  return (
    <section id="review" className="panel stack">
      <div className="row">
        <h2>Singularity 2.0 · Payment review ({reviews.length})</h2>
        <div className="tools">
          <a className="pill" href="/admin/email">Email finalists ↗</a>
          <a className="pill" href="/manage?refresh=1#review">
            Refresh
          </a>
          <a className="pill" href="/admin#singularity">
            Responses & overview ↗
          </a>
          <a className="pill" href="/singularity-hack/responses">
            Download CSV ↓
          </a>
        </div>
      </div>
      <p>
        Match the UPI reference and amount against the receiving account for
        each track. Rejecting a payment releases the spot.
      </p>
      {!reviews.length && <p>No payments awaiting review.</p>}
      {reviews.map((r) => (
        <form className="row item" key={r.id} action={reviewPayment}>
          <div>
            <strong>{r.display_name || r.team}</strong>
            {r.display_name &&
              r.display_name !== r.team &&
              ` (registered as ${r.team})`}
            <p>
              {trackLabel(r.track)} · ₹{r.amount.toLocaleString("en-IN")} · UPI reference{" "}
              <b>{r.payment_id}</b>
            </p>
          </div>
          <input type="hidden" name="id" value={r.id} />
          <div className="tools">
            <button className="pill accent" name="decision" value="Confirmed">
              Confirm received ₹1,000
            </button>
            <button className="pill" name="decision" value="Failed">
              Reject payment
            </button>
          </div>
        </form>
      ))}
    </section>
  );
}
