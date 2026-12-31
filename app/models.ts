import type { EventRow } from "./report";
export type Question = {
  label: string;
  kind: "Text" | "Choice" | "Paragraph";
  options: string;
  required: boolean;
  newStep?: boolean;
};
export type Show = EventRow & {
  registrationClosed?: boolean;
  registrationUrl?: string;
  price: number;
  venue: string;
  starts: string;
  description: string;
  artwork: number;
  questions: Question[];
  published: boolean;
  remaining: number;
};
export type Club = { name: string; description: string };
export type User = {
  email: string;
  admin: boolean;
  clubs: string[];
  demo: boolean;
};
export type Booking = {
  id: string;
  event_id: string;
  email: string;
  attendee: string;
  answers: Record<string, string>;
  amount: number;
  state: string;
  ticket: string;
  status: string;
  payment_id: string;
};
export type Site = {
  readOnly?: boolean;
  events: Show[];
  clubs: Club[];
  user: User;
  bookings: Booking[];
  managers: { email: string; club: string }[];
  now: string;
  today: string;
  pay: string;
};
const eventDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export const fmt = (date: string) => eventDate.format(new Date(date));
export const price = (n: number) =>
  n ? "₹" + n.toLocaleString("en-IN") : "Free";

export const eventHref = (e: Show) => e.registrationUrl ?? "/events/" + e.id;
export const eventTime = (e: Show) =>
  e.date ? fmt(e.date) + " · " + e.starts + " IST" : "RSVP Form";
