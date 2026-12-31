import { teamResponses } from "../singularity-hack/responses";
import { trackLabel, tracks } from "../singularity-hack/rules";
import { hostedDemo } from "../db";
import "./finalists.css";

export default async function Finalists() {
  if (hostedDemo) return null;
  const teams = await teamResponses();
  const submitted = teams.filter((t) => t.response);
  const paid = teams.filter((t) => t.status === "Confirmed");
  const revenue = paid.reduce((n, t) => n + (t.amount ?? 0), 0);
  const metrics = [
    ["Responses", submitted.length + " / " + teams.length],
    ["In review", teams.filter((t) => t.status === "Review").length],
    ["Paid teams", paid.length],
    [
      "Confirmed participants",
      paid.reduce((n, t) => n + (t.response?.members?.length ?? 0), 0),
    ],
    ["Received", "₹" + revenue.toLocaleString("en-IN")],
  ];
  return (
    <section id="singularity" className="finalist-report">
      <div className="finalist-head">
        <div>
          <small>E-Cell · All time</small>
          <h2>Singularity 2.0</h2>
        </div>
        <a href="/admin/email">Email finalists ↗</a>
        <a href="/manage#review">Review payments ↗</a>
        <a href="/singularity-hack/responses">Download CSV ↓</a>
      </div>
      <dl>
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details open>
        <summary>Track availability</summary>
        <div className="finalist-scroll">
          <table>
            <thead>
              <tr>
                <th>Track</th>
                <th>Reserved</th>
                <th>In review</th>
                <th>Paid</th>
                <th>Available</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((track) => {
                const active = teams.filter((t) => t.payment_track === track);
                return (
                  <tr key={track}>
                    <td>{trackLabel(track)}</td>
                    {["Pending", "Review", "Confirmed"].map((status) => (
                      <td key={status}>
                        {active.filter((t) => t.status === status).length}
                      </td>
                    ))}
                    <td>{20 - active.length} / 20</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Team responses ({submitted.length})</summary>
        <div className="finalist-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Team",
                  "Track",
                  "Leader",
                  "Phone",
                  "Email",
                  "Other members",
                  "Payment",
                  "Reference",
                ].map((v) => (
                  <th key={v}>{v}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {teams.map((t) => {
                const r = t.response;
                return (
                  <tr key={t.name}>
                    <td>
                      {r?.teamName || t.name}
                      {r?.teamName && r.teamName !== t.name && (
                        <small> ({t.name})</small>
                      )}
                    </td>
                    <td>
                      {r?.track
                        ? trackLabel(r.track)
                        : r
                          ? "Check response"
                          : "No response"}
                    </td>
                    <td>{r?.members?.[0]}</td>
                    <td>{r?.phone}</td>
                    <td>{r?.email}</td>
                    <td>{r?.members?.slice(1).join(", ")}</td>
                    <td>{t.status || "Unpaid"}</td>
                    <td>{t.payment_id}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <small>
        Confirmed team payments count toward revenue on the verification date.
        They do not issue tickets.
      </small>
    </section>
  );
}
