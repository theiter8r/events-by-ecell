import {paymentClosed} from "./rules";
import { social } from "../social";
import { sharedRead } from "../shared-read";
import { hostedDemo, query } from "../db";
import Form from "./form";
import "./style.css";
export const dynamic = "force-dynamic";
export const metadata = {
  ...social("singularity-hack"),
  robots: { index: false },
};
const teamOptions = sharedRead(30000, () =>
  query<{ name: string; size: number }>(
    "select name,jsonb_array_length(original) as size from singularity_teams order by lower(name)",
  ),
);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const { demo } = await searchParams;
  const practice = demo === "1" || demo === "3";
  if (hostedDemo && !practice)
    return <p>The RSVP form is unavailable in demo mode.</p>;
  const teams = practice
    ? demo === "3"
      ? [{ name: "Demo Trio", size: 3 }]
      : [{ name: "Demo Team", size: 4 }]
    : await teamOptions();
  return (
    <main className="sh">
      <section>
        <header>
          <small>E-CELL　 /　 {practice ? "DEMO" : "FINALISTS"}</small>
          <h1>Singularity Hack</h1>
          <p>RSVP Form</p>
        </header>
        <Form
          key={practice ? teams[0].name : "live"}
          practice={practice}
          initiallyClosed={paymentClosed()}
          ready={!!process.env.DATABASE_URL}
          teams={teams}
        />
      </section>
    </main>
  );
}
