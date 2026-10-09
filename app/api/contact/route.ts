import { NextResponse, type NextRequest } from "next/server";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { company } from "../../company";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function field(fd: FormData, key: string, max = 2000): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(request: NextRequest) {
  const fd = await request.formData();
  const back = (query: string) => NextResponse.redirect(new URL(`/contact?${query}`, request.url), 303);

  // Honeypot: bots fill the hidden field; humans never see it.
  if (field(fd, "website_url")) return back("sent=1");

  const name = field(fd, "name", 200);
  const email = field(fd, "email", 200);
  const phone = field(fd, "phone", 40);
  const message = field(fd, "message", 5000);
  const smsConsent = field(fd, "sms_consent") === "yes";

  if (!name || !EMAIL_RE.test(email) || !message) return back("error=invalid");

  const region = process.env.AWS_REGION || process.env.AWS_SES_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!region || !accessKeyId || !secretAccessKey) {
    console.error("[contact] AWS SES credentials are not set; message from", email, "was not delivered");
    return back("error=config");
  }

  const to = process.env.CONTACT_TO_EMAIL || company.email;
  // Must be an address on a domain verified in SES.
  const from = process.env.CONTACT_FROM_EMAIL || company.email;
  const text = [
    `New contact form submission from ${company.website}/contact`,
    ``,
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone || "(not provided)"}`,
    `SMS consent: ${smsConsent ? "YES, opted in" : "no"}`,
    `Submitted: ${new Date().toISOString()}`,
    `IP: ${request.headers.get("x-forwarded-for") || "unknown"}`,
    ``,
    `Message:`,
    message,
  ].join("\n");

  let ok = false;
  try {
    const ses = new SESv2Client({ region, credentials: { accessKeyId, secretAccessKey } });
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: `StudioLabs website <${from}>`,
        Destination: { ToAddresses: [to] },
        ReplyToAddresses: [`${name} <${email}>`],
        Content: {
          Simple: {
            Subject: { Data: `Contact form: ${name}${smsConsent ? " (SMS opt-in)" : ""}`, Charset: "UTF-8" },
            Body: { Text: { Data: text, Charset: "UTF-8" } },
          },
        },
      }),
    );
    ok = true;
  } catch (err) {
    console.error("[contact] SES send failed", err);
  }

  return ok ? back("sent=1") : back("error=send");
}
