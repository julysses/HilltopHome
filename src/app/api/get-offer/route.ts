import { NextResponse } from "next/server";
import { SMS_CONSENT_COPY, SMS_CONSENT_VERSION } from "../../../lib/constants";
import { isCompletePropertyAddress, PROPERTY_ADDRESS_ERROR } from "../../../lib/propertyAddress";
import { validateSellerContact } from "../../../lib/sellerInput";
import { canReceiveSellerEmail } from "../../../lib/sellerEmailDomain";
import type { GetOfferSubmitPayload } from "@/components/forms/GetOfferForm/types";

const WHOLESALE_FORM_SLUG = "hilltop-home-co";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  // This single-business site has a verified public CRM endpoint.
  // Environment overrides remain available for isolated deployments.
  const base = (process.env.WHOLESALE_API_BASE || "https://wholesale-automation.vercel.app").replace(/\/$/, "");

  let payload: GetOfferSubmitPayload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || !payload.answers ||
      typeof payload.answers !== "object" || Array.isArray(payload.answers)) {
    return NextResponse.json({ success: false, error: "Answers are required" }, { status: 400 });
  }

  if (!isCompletePropertyAddress(payload.answers.property_address)) {
    return NextResponse.json({ success: false, error: PROPERTY_ADDRESS_ERROR }, { status: 422 });
  }
  if (payload.answers.seller_pilot === "dallas14") {
    const { listing_status, sale_window, condition, timeline } = payload.answers;
    if (!["yes", "no"].includes(listing_status ?? "") ||
        !["14d", "30d", "1_3mo", "3_6mo"].includes(sale_window ?? "") ||
        timeline !== (sale_window === "14d" || sale_window === "30d" ? "asap" : sale_window) ||
        !["good", "cosmetic", "major_repairs", "unsure"].includes(condition)) {
      return NextResponse.json({success:false,error:"Complete listing status, condition and selling timeline."}, {status:422});
    }
  }
  const contactErrors = Object.values(validateSellerContact(payload.answers));
  if (contactErrors.length) {
    return NextResponse.json({ success: false, error: contactErrors[0] }, { status: 422 });
  }

  if (payload.answers.sms_opt_in === true &&
      (payload.answers.sms_consent_text !== SMS_CONSENT_COPY || payload.answers.sms_consent_version !== SMS_CONSENT_VERSION)) {
    return NextResponse.json({ success: false, error: "The SMS disclosure has changed. Reload the page and review it before opting in." }, { status: 409 });
  }
  if (typeof payload.request_id !== "string" || !UUID_PATTERN.test(payload.request_id)) {
    return NextResponse.json({ success: false, error: "Please reload the form before submitting." }, { status: 400 });
  }
  const email = payload.answers.email?.trim();
  if (email && !await canReceiveSellerEmail(email)) {
    return NextResponse.json({ success: false, field: "email", error: "Enter an email address with a domain that can receive mail." }, { status: 422 });
  }
  let consentSource: string | null = null;
  try {
    const source = new URL(payload.landing_page_url || "");
    if (["https://hilltophome.co", "https://www.hilltophome.co"].includes(source.origin) &&
        ["/", "/get-an-offer", "/get-an-offer/"].includes(source.pathname)) {
      consentSource = source.origin + source.pathname;
    }
  } catch { /* Unknown source stays null rather than inventing evidence. */ }

  // Store the server-controlled disclosure with the durable CRM receipt.
  const wholesaleBody = {
    request_id: payload.request_id,
    answers: {
      ...payload.answers,
      sms_opt_in: payload.answers.sms_opt_in === true,
      sms_consent_text: SMS_CONSENT_COPY,
      sms_consent_version: SMS_CONSENT_VERSION,
      sms_consent_recorded_at: new Date().toISOString(),
      sms_consent_source: consentSource,
    },
    utm_source: payload.utm_source,
    utm_medium: payload.utm_medium,
    utm_campaign: payload.utm_campaign,
  };

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(`${base}/api/forms/${WHOLESALE_FORM_SLUG}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(wholesaleBody),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return NextResponse.json({ success: false, error: "Upstream request failed" }, { status: 502 });
  }

  if (!upstreamRes.ok) {
    return NextResponse.json(
      { success: false, error: "Upstream rejected submission" },
      { status: upstreamRes.status },
    );
  }

  let upstreamJson: { success?: boolean; submission_id?: string; processing_status?: string; message?: string; redirect_url?: string | null };
  try {
    upstreamJson = await upstreamRes.json();
    if (upstreamJson?.success !== true || upstreamJson.submission_id !== payload.request_id || upstreamJson.processing_status !== "processed") throw new Error("Unconfirmed receipt");
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to confirm submission. Please contact us before resubmitting." },
      { status: 502 },
    );
  }

  // Do not send intake contact details or SMS consent to advertising providers.

  return NextResponse.json({
    success: upstreamJson.success,
    submission_id: upstreamJson.submission_id,
    processing_status: upstreamJson.processing_status,
    message: upstreamJson.message,
    redirect_url: upstreamJson.redirect_url,
  });
}
