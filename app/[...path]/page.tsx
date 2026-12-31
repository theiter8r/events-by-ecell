import PaymentReview from "../singularity-hack/review";
import { withFinalists } from "../singularity-hack/listing";
import { hostedDemo } from "../db";
import { site } from "../data";
import Portal from "../portal";
import { notFound, redirect } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { path } = await params;
  const [page] = path;
  if (!["events", "clubs", "tickets", "manage", "login"].includes(page))
    notFound();
  if (page === "events" && path[1] === "singularity-hack")
    redirect("/singularity-hack");
  const data = await site(page === "manage");
  if (!hostedDemo && (page === "clubs" || (page === "events" && !path[1]))) {
    data.events = await withFinalists(data.events);
  }
  if (["tickets", "manage"].includes(page) && !data.user.email)
    redirect("/login?next=/" + page);
  const next = (await searchParams).next;
  return (
    <Portal
      data={data}
      path={path}
      review={
        page === "manage" && data.user.admin && !hostedDemo ? (
          <PaymentReview />
        ) : null
      }
      next={
        typeof next === "string" &&
        /^\/(admin|manage|tickets|events\/[\w-]+)$/.test(next)
          ? next
          : "/"
      }
    />
  );
}

import { social, publicEvent } from "../social";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const {
    path: [page, id],
  } = await params;
  if (page === "events")
    return social("events", id ? await publicEvent(id) : undefined, id);
  if (page === "clubs") return social(id === "E-Cell" ? "e-cell" : "clubs");
  return { robots: { index: false } };
}
