import Image from "next/image";
import { paymentClosed } from "./rules";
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
  query<{ name: string; leader: string; size: number }>(
    "select name,original->>0 as leader,jsonb_array_length(original) as size from singularity_teams order by lower(name)",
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
      ? [{ name: "Demo Trio", leader: "Asha Rao", size: 3 }]
      : [{ name: "Demo Team", leader: "Asha Rao", size: 4 }]
    : await teamOptions();
  return (
    <main className="sh">
      <section>
        <header>
          <div className="canopy">
            <Image
              src="/email/canopy.jpg"
              alt=""
              width={1080}
              height={864}
              loading="eager"
              unoptimized
            />
          </div>
          <small>
            <Image src="/icon.svg" alt="" width={24} height={24} unoptimized />
            E-CELL　 /　 {practice ? "DEMO" : "FINALISTS"}
          </small>
          <h1>
            <Image
              src="/email/singularity.png"
              alt="Singularity 2.0"
              width={498}
              height={81}
              loading="eager"
              unoptimized
            />
          </h1>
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
