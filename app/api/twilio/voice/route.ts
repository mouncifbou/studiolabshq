import type { NextRequest } from "next/server";
import { escapeXml, twilioAuthorized, twiml } from "../auth";

/** Twilio "A call comes in" webhook: ring the owner's mobile, then play a message. */
export async function POST(request: NextRequest) {
  const params = new URLSearchParams(await request.text());
  if (!twilioAuthorized(request, params)) return new Response("Forbidden", { status: 403 });

  const forwardTo = process.env.TWILIO_FORWARD_TO;
  const callerId = process.env.TWILIO_NUMBER || params.get("To") || "";
  const fallback = `<Say language="en-US">Thank you for calling Studio Labs. We cannot take your call right now. Please send us a text message or email info at studiolabs h q dot com.</Say>`;

  if (!forwardTo) return twiml(fallback);
  return twiml(
    `<Dial timeout="25" callerId="${escapeXml(callerId)}" answerOnBridge="true">${escapeXml(forwardTo)}</Dial>${fallback}`,
  );
}
