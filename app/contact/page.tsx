import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { company } from "../company";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";

export const metadata: Metadata = {
  title: "Contact | StudioLabs LLC",
  description: "Contact StudioLabs LLC about a project, a quote, or support.",
  alternates: { canonical: "/contact" },
};

const input =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-100";
const label = "text-sm font-medium text-zinc-700 dark:text-zinc-300";

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const sent = params.sent === "1";
  const error = typeof params.error === "string" ? params.error : null;
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

  return (
    <div className="flex flex-1 flex-col bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <SiteHeader />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-12 px-6 py-20">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Contact us</h1>
          <p className="max-w-2xl leading-7 text-zinc-600 dark:text-zinc-400">
            Tell us about your project or ask a question. We reply within one
            business day by email, and by text message if you opt in below.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-[1fr_280px]">
          <section className="flex flex-col gap-5">
            {sent && (
              <div className="rounded-md border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-900 dark:border-green-800 dark:bg-green-950 dark:text-green-200">
                Thank you. Your message has been received and we will reply within one business day.
              </div>
            )}
            {error && (
              <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
                {error === "config"
                  ? `We could not send your message right now. Please email us at ${company.email}.`
                  : error === "invalid"
                    ? "Please fill in your name, a valid email address, and a message."
                    : error === "captcha"
                      ? "We could not confirm you are human. Please try again."
                      : error === "rate"
                        ? `Too many messages from your connection. Please try again later or email ${company.email}.`
                        : `Something went wrong. Please try again or email ${company.email}.`}
              </div>
            )}

            <form method="post" action="/api/contact" className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="name" className={label}>Full name</label>
                  <input id="name" name="name" type="text" required autoComplete="name" className={input} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className={label}>Email</label>
                  <input id="email" name="email" type="email" required autoComplete="email" className={input} />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="phone" className={label}>Mobile phone (optional)</label>
                <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="+1 555 123 4567" className={input} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="message" className={label}>How can we help?</label>
                <textarea id="message" name="message" required rows={5} className={input} />
              </div>

              <div className="hidden" aria-hidden="true">
                <label htmlFor="website_url">Website</label>
                <input id="website_url" name="website_url" type="text" tabIndex={-1} autoComplete="off" />
              </div>

              <label className="flex items-start gap-3 rounded-md border border-zinc-200 p-4 text-sm leading-6 text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
                <input
                  id="sms_consent"
                  name="sms_consent"
                  type="checkbox"
                  value="yes"
                  className="mt-1 h-4 w-4 flex-none"
                />
                <span>
                  By checking this box, you agree to receive SMS text messages
                  from {company.name} related to your inquiry, project updates,
                  appointment reminders, and customer support at the mobile
                  number provided. Message frequency varies. Message and data
                  rates may apply. Reply STOP to opt out at any time and HELP
                  for help. Consent is not a condition of purchase. See our{" "}
                  <Link href="/privacy" className="underline">Privacy Policy</Link> and{" "}
                  <Link href="/terms" className="underline">Terms of Service</Link>.
                </span>
              </label>

              {turnstileSiteKey && (
                <div className="cf-turnstile" data-sitekey={turnstileSiteKey} data-theme="auto" data-size="flexible" />
              )}

              <button
                type="submit"
                className="w-full rounded-md bg-zinc-900 px-5 py-3 text-base font-semibold text-white hover:bg-zinc-700 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                Send message
              </button>
            </form>
          </section>

          <aside className="flex flex-col gap-6 text-sm">
            <div className="flex flex-col gap-1">
              <p className="font-semibold">{company.name}</p>
              <p className="text-zinc-600 dark:text-zinc-400">{company.address}</p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-semibold">Phone</p>
              <p className="text-zinc-600 dark:text-zinc-400">{company.phone}</p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-semibold">Email</p>
              <p className="text-zinc-600 dark:text-zinc-400">{company.email}</p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-semibold">Text message support</p>
              <p className="text-zinc-600 dark:text-zinc-400">
                Reply STOP to any message to unsubscribe, or HELP for assistance.
                You can also email {company.email} or call {company.phone}.
              </p>
            </div>
          </aside>
        </div>
      </main>

      <SiteFooter />
      {turnstileSiteKey && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" async defer />
      )}
    </div>
  );
}
