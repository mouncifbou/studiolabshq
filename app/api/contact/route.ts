import { NextResponse, type NextRequest } from "next/server";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { company } from "../../company";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Per-IP limit. Serverless instances don't share memory, so this is a
// best-effort layer; Turnstile below is the real protection.
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return true;
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

async function turnstileOk(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true; // not configured yet: don't block the form
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8_000),
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}

function field(fd: FormData, key: string, max = 2000): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(request: NextRequest) {
  const fd = await request.formData();
  const back = (query: string) => NextResponse.redirect(new URL(`/contact?${query}`, request.url), 303);

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";

  // Honeypot: bots fill the hidden field; humans never see it.
  if (field(fd, "website_url")) return back("sent=1");
  if (rateLimited(ip)) return back("error=rate");
  if (!(await turnstileOk(field(fd, "cf-turnstile-response", 4000), ip))) return back("error=captcha");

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
    `IP: ${ip}`,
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
