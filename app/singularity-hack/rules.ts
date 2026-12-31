import { z } from "zod";
// The full 11:59 PM minute on 2 January is included.
export const paymentClose = Date.parse("2027-01-03T00:00:00+05:30");
export const deadlineLabel = "2 January 2027, 11:59 PM IST";
export const paymentWindow = { endsAt: () => paymentClose };
export const paymentClosed = (now = Date.now()) =>
  now >= paymentWindow.endsAt();
export const tracks = [
  "Cyberwave AI Hardware Track",
  "Health & Emergency Services",
  "FinTech",
  "Environmental",
] as const;
// Stored track values are database keys. Only the displayed name changed.
export const trackLabel = (track: string) =>
  track.replace("Cyberwave AI Hardware Track", "AI Hardware Track");
export const ownProblem =
  "Already have a problem you want to solve? If it fits any of these tracks, you’re welcome to bring it.";
export const teamNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/[\p{L}\p{N}]/u)
  .regex(/^[^\p{Cc}\u202a-\u202e\u2066-\u2069]+$/u)
  .transform((value) => value.replace(/\s+/g, " "));
export type Entry = {
  teamName?: string;
  members: string[];
  email: string;
  phone: string;
  track: string;
};
export type Team = {
  status?: string;
  method?: string | null;
  expires?: number | null;
  reservation?: string | null;
  original: string[];
  revision: number;
  response: Entry | null;
};
export const phonePattern = "(?:\\+91[ ]?)?[6-9][0-9]{9}";
export function validate(input: unknown, limit: number) {
  const result = z
    .object({
      teamName: teamNameSchema.optional(),
      members: z
        .array(
          z
            .string()
            .trim()
            .min(1)
            .max(100)
            .regex(/\p{L}/u)
            .refine((v) => !v.includes("|")),
        )
        .length(limit),
      email: z
        .email()
        .max(180)
        .refine((v) => !v.includes("|")),
      phone: z
        .string()
        .trim()
        .regex(new RegExp("^" + phonePattern + "$")),
      track: z.enum(tracks),
    })
    .strict()
    .safeParse(input);
  if (!result.success) return;
  const keys = result.data.members.map((name) =>
    name.normalize("NFKC").replace(/\s+/g, " ").toLowerCase(),
  );
  if (new Set(keys).size !== keys.length) return;
  return result.data;
}
export function choose(names: string[], index: number, value: string) {
  const next = [...names],
    other = names.indexOf(value);
  if (other >= 0) next[other] = names[index];
  next[index] = value;
  return next;
}
