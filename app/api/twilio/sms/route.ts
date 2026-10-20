import type { NextRequest } from "next/server";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { company } from "../../../company";
import { escapeXml, twilioAuthorized, twiml } from "../auth";

/** Twilio "A message comes in" webhook: email the text to the inbox and forward it to the owner's mobile. */
export async function POST(request: NextRequest) {
  const params = new URLSearchParams(await request.text());
  if (!twilioAuthorized(request, params)) return new Response("Forbidden", { status: 403 });

  const from = params.get("From") || "unknown";
  const body = (params.get("Body") || "").trim();
  const media = Number(params.get("NumMedia") || "0");
  const summary = `${body || "(no text)"}${media > 0 ? ` [+${media} attachment(s)]` : ""}`;

  // 1. Email a copy (free, reliable archive).
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (region && accessKeyId && secretAccessKey) {
    try {
      const ses = new SESv2Client({ region, credentials: { accessKeyId, secretAccessKey } });
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: `StudioLabs SMS <${process.env.CONTACT_FROM_EMAIL || company.email}>`,
          Destination: { ToAddresses: [process.env.CONTACT_TO_EMAIL || company.email] },
          Content: {
            Simple: {
              Subject: { Data: `SMS from ${from}`, Charset: "UTF-8" },
              Body: {
                Text: {
                  Data: `From: ${from}\nTo: ${params.get("To") || ""}\nReceived: ${new Date().toISOString()}\n\n${summary}\n\nReply by texting ${from} from the Twilio console or the business line.`,
                  Charset: "UTF-8",
                },
              },
            },
          },
        }),
      );
    } catch (err) {
      console.error("[twilio-sms] SES send failed", err);
    }
  }

  // 2. Forward to the owner's mobile unless disabled.
  const forwardTo = process.env.TWILIO_FORWARD_TO;
  const forwardSms = (process.env.TWILIO_FORWARD_SMS || "true") !== "false";
  if (forwardTo && forwardSms) {
    return twiml(`<Message to="${escapeXml(forwardTo)}">SMS from ${escapeXml(from)}: ${escapeXml(summary).slice(0, 1200)}</Message>`);
  }
  return twiml("");
}
