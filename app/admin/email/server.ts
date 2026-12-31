import { createDecipheriv, scryptSync } from "node:crypto";
import { z } from "zod";

export const enabled = () =>
  Boolean(
    process.env.DATABASE_URL &&
    process.env.GOOGLE_CLIENT_ID &&
    process.env.MAIL_ENCRYPTION_KEY &&
    process.env.SINGULARITY_EMAIL_SEND_ENABLED === "true",
  );
export const draftSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(1)
    .max(150)
    .regex(/^[^\r\n]+$/),
  html: z
    .string()
    .min(1)
    .max(80000)
    .refine((s) => !!s.trim()),
});
export function unlock(row: {
  team: string;
  email: string;
  encrypted_code: string;
  code_hash: string;
}) {
  const blob = Buffer.from(row.encrypted_code, "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(process.env.MAIL_ENCRYPTION_KEY!, "hex"),
    blob.subarray(0, 12),
  );
  cipher.setAAD(Buffer.from(JSON.stringify([row.team, row.email])));
  cipher.setAuthTag(blob.subarray(-16));
  const code = Buffer.concat([
    cipher.update(blob.subarray(12, -16)),
    cipher.final(),
  ]).toString();
  if (scryptSync(code, row.team, 32).toString("hex") !== row.code_hash)
    throw Error("Code changed");
  return code;
}
export function message(
  email: string,
  { subject, html }: { subject: string; html: string },
) {
  const to = z.email().parse(email);
  const encoded = Array.from(subject)
    .reduce<string[]>(
      (words, c) => {
        if (Buffer.byteLength(words.at(-1)! + c) > 42) words.push("");
        words[words.length - 1] += c;
        return words;
      },
      [""],
    )
    .map((w) => "=?UTF-8?B?" + Buffer.from(w).toString("base64") + "?=")
    .join("\r\n ");
  return Buffer.from(
    [
      "To: " + to,
      "Subject: " + encoded,
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(html)
        .toString("base64")
        .match(/.{1,76}/g)
        ?.join("\r\n"),
    ].join("\r\n"),
  ).toString("base64url");
}
