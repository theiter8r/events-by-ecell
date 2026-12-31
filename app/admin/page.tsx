import Finalists from "./finalists";
import Dashboard from "../dashboard";
import { load, sheetsReady, identity } from "../data";
import { redirect } from "next/navigation";
export default async function Page() {
  if (!(await identity()).admin) redirect("/login?next=/admin");
  return (
    <Dashboard
      finalists={<Finalists />}
      data={await load()}
      ready={sheetsReady()}
    />
  );
}
