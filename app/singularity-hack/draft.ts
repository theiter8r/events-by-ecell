import { z } from "zod";
import { tracks, type Team } from "./rules";

const members = z.array(z.string().max(100)).min(2).max(4);
const fields = z.object({
  names: members,
  size: z.number().int().min(2).max(4),
  phone: z.string(),
  email: z.string(),
  track: z.union([z.literal(""), z.enum(tracks)]),
  teamName: z.string().max(120),
  step: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  renaming: z.boolean(),
});
export type DraftFields = z.infer<typeof fields>;
const demo = z.object({
  original: members,
  revision: z.number().int(),
  response: z
    .object({
      members,
      phone: z.string(),
      email: z.string(),
      track: z.enum(tracks),
      teamName: z.string().optional(),
    })
    .nullable(),
  status: z.enum(["Pending", "Review", "Confirmed"]).optional(),
  method: z.literal("manual").nullish(),
});
const draft = z.object({
  saved: z.number(),
  revision: z.number().int(),
  fields: fields.optional(),
  rename: z.string().max(120).optional(),
  demo: demo.optional(),
  reference: z.string().max(12).optional(),
});
export const lastTeam = "singularity:last-team";
export function draftKey(practice: boolean, name: string) {
  if (practice)
    return name === "Demo Team"
      ? "singularity:demo:v1"
      : "singularity:demo:v1:" + name;
  return "singularity:team:v1:" + name;
}
export function readDraft(
  key: string,
  storage?: Pick<Storage, "getItem" | "removeItem">,
) {
  try {
    storage ??= localStorage;
    const raw = storage.getItem(key);
    if (!raw) return;
    const parsed = draft.safeParse(JSON.parse(raw));
    if (parsed.success && Date.now() - parsed.data.saved < 86400000)
      return parsed.data;
    storage.removeItem(key);
  } catch {
    // A blocked storage API or malformed draft must not prevent registration.
  }
}
export function canResume(team: Team, saved: ReturnType<typeof readDraft>) {
  const values = saved?.fields;
  return (
    !!values &&
    !team.status &&
    saved.revision === team.revision &&
    values.step < 3 &&
    values.names.length === team.original.length &&
    values.size === values.names.length
  );
}
