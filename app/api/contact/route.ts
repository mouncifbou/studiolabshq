import { NextResponse, type NextRequest } from "next/server";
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

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    console.error("[contact] BREVO_API_KEY is not set; message from", email, "was not delivered");
    return back("error=config");
  }

  const to = process.env.CONTACT_TO_EMAIL || company.email;
  // Must be a sender address verified in Brevo. Defaults to the company email.
  const from = process.env.CONTACT_FROM_EMAIL || company.email;
  const submittedAt = new Date().toISOString();
  const text = [
    `New contact form submission from ${company.website}/contact`,
    ``,
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone || "(not provided)"}`,
    `SMS consent: ${smsConsent ? "YES, opted in" : "no"}`,
    `Submitted: ${submittedAt}`,
    `IP: ${request.headers.get("x-forwarded-for") || "unknown"}`,
    ``,
    `Message:`,
    message,
  ].join("\n");

  let ok = false;
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "StudioLabs website", email: from },
        to: [{ email: to }],
        replyTo: { email, name },
        subject: `Contact form: ${name}${smsConsent ? " (SMS opt-in)" : ""}`,
        textContent: text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    ok = res.ok;
    if (!res.ok) console.error("[contact] Brevo responded", res.status, await res.text().catch(() => ""));
  } catch (err) {
    console.error("[contact] Brevo request failed", err);
  }

  return ok ? back("sent=1") : back("error=send");
}
