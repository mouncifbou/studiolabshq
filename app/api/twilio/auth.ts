import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Accepts a request only if it really comes from Twilio.
 * Preferred: X-Twilio-Signature validated with TWILIO_AUTH_TOKEN.
 * Fallback: a shared secret in the webhook URL (?key=...), which only Twilio knows.
 */
export function twilioAuthorized(request: Request, params: URLSearchParams): boolean {
  const url = new URL(request.url);
  const secret = process.env.TWILIO_WEBHOOK_SECRET;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (authToken) {
    const header = request.headers.get("x-twilio-signature") || "";
    const keys = Array.from(params.keys()).sort();
    const data = url.toString() + keys.map((k) => k + (params.get(k) ?? "")).join("");
    const expected = createHmac("sha1", authToken).update(data).digest("base64");
    const a = Buffer.from(header);
    const b = Buffer.from(expected);
    if (a.length === b.length && timingSafeEqual(a, b)) return true;
  }
  if (secret) {
    const given = url.searchParams.get("key") || "";
    const a = Buffer.from(given);
    const b = Buffer.from(secret);
    return a.length === b.length && timingSafeEqual(a, b);
  }
  return false;
}

export function twiml(xml: string): Response {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${xml}</Response>`, {
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c] as string);
}
