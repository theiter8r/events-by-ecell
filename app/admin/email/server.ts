import { createDecipheriv, scryptSync } from "node:crypto";
import { createTransport } from "nodemailer";
import { z } from "zod";

export const connected = () =>
  Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD);
export const enabled = () =>
  Boolean(
    process.env.DATABASE_URL &&
    connected() &&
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
  return {
    from: {
      name: "Shubham from Singularity 2.0",
      address: process.env.SMTP_USER!,
    },
    to: z.email().parse(email),
    subject,
    html,
  };
}
export type Delivery = "Sent" | "Rejected" | "Check Gmail";
/** Only report Rejected when Gmail definitely did not accept the message. */
export function failure(error: unknown): Delivery {
  const { code, responseCode } = (error ?? {}) as {
    code?: string;
    responseCode?: number;
  };
  return (responseCode ?? 0) >= 400 ||
    ["EAUTH", "EENVELOPE", "EDNS"].includes(code ?? "")
    ? "Rejected"
    : "Check Gmail";
}
export async function deliver(
  mail: ReturnType<typeof message>,
): Promise<Delivery> {
  try {
    await createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    }).sendMail(mail);
    return "Sent";
  } catch (error) {
    return failure(error);
  }
}
