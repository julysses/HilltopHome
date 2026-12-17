"use client";

import { Suspense, useEffect, useReducer, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { isPaidMetaOffer } from "@/components/analytics/trackLeadEvent";
import { isCompletePropertyAddress } from "@/lib/propertyAddress";
import { formReducer, initialFormState } from "./formReducer";
import { useUtmCapture } from "./useUtmCapture";
import { validateAll } from "./validation";
import { clearPendingInquiry, readPendingInquiry, receiptMatches, savePendingInquiry, UNCERTAIN_INQUIRY_MESSAGE, type PendingInquiry } from "./pendingInquiry";
import { PropertyContactSection } from "./PropertyContactSection";
import { MotivationTimelineSection } from "./MotivationTimelineSection";
import { ConditionOccupancySection } from "./ConditionOccupancySection";
import { ConsentSection } from "./ConsentSection";
import { ConfirmationState } from "./ConfirmationState";
import { SubmitError } from "./SubmitError";

type GetOfferFormProps = {
  variant?: "embedded" | "standalone";
};

function GetOfferFormInner({ variant = "embedded" }: GetOfferFormProps) {
  const [state, dispatch] = useReducer(formReducer, initialFormState);
  const [confirmationMessage, setConfirmationMessage] = useState<string>();
  const [measurementReceipt, setMeasurementReceipt] = useState<string>();
  const [pending, setPending] = useState<PendingInquiry | null>(null);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const draftRef = useRef<PendingInquiry | null>(null);
  const busy = useRef(false);
  const formRef = useRef<HTMLDivElement>(null);
  const pendingAddressIncomplete = pending !== null && !isCompletePropertyAddress(pending.payload.answers.property_address);
  const offerMeasurementEnabled = variant === "standalone" && Boolean(process.env.NEXT_PUBLIC_META_OFFER_DATASET_ID);
  useUtmCapture(dispatch);

  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get("pilot") === "dallas14") {
        dispatch({ type: "SET_FIELD", field: "seller_pilot", value: true });
      }
      const draft = readPendingInquiry(window.sessionStorage);
      if (draft) {
        draftRef.current = draft;
        setPending(draft);
        dispatch({ type: "RESTORE_PENDING", state: draft.snapshot });
        dispatch({ type: "SUBMIT_ERROR", message: UNCERTAIN_INQUIRY_MESSAGE });
      }
    } catch {
      setBlocked(true);
      dispatch({ type: "SUBMIT_ERROR", message: "This browser cannot recover a previous inquiry. Please call us before submitting again." });
    } finally { setReady(true); }
  }, []);

  async function handleSubmit() {
    if (busy.current || blocked || !ready) return;
    const isFirstAttempt = draftRef.current === null;
    if (isFirstAttempt) {
      const errors = validateAll(state);
      if (Object.keys(errors).length > 0) {
        dispatch({ type: "SET_ERRORS", errors });
        // On a long mobile form, inline errors can be above the submit button.
        // Bring the first missing answer into view instead of appearing inert.
        const firstField = Object.keys(errors)[0];
        window.requestAnimationFrame(() => {
          const field = formRef.current?.querySelector<HTMLElement>(
            `[id="${firstField}"], [name="${firstField}"]`,
          );
          field?.focus({ preventScroll: true });
          field?.scrollIntoView({ block: "center", behavior: "auto" });
        });
        return;
      }
    }

    busy.current = true;
    let draft = draftRef.current;
    if (!draft) {
      try {
        draft = savePendingInquiry(window.sessionStorage, state, crypto.randomUUID());
        draftRef.current = draft;
        setPending(draft);
      } catch {
        busy.current = false;
        setBlocked(true);
        dispatch({ type: "SUBMIT_ERROR", message: "This browser could not save your inquiry safely. Please call us for help." });
        return;
      }
    }

    dispatch({ type: "SUBMIT_START" });

    try {
      const res = await fetch("/api/get-offer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft.payload),
        signal: AbortSignal.timeout(40_000),
      });

      if (!res.ok) {
        // Only a first, definite pre-write validation rejection releases editing.
        // A retry may refer to an inquiry saved before its acknowledgement was lost.
        if (isFirstAttempt && (res.status === 400 || res.status === 422)) {
          clearPendingInquiry(window.sessionStorage, draft);
          draftRef.current = null;
          setPending(null);
          const rejection = await res.json().catch(() => null);
          if (rejection?.field === "email" && typeof rejection.error === "string") {
            dispatch({ type: "SET_ERRORS", errors: { email: rejection.error } });
            dispatch({ type: "SUBMIT_ERROR", message: "" });
            window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>("#email")?.focus());
            return;
          }
          dispatch({ type: "SUBMIT_ERROR", message: "Please check your answers and try again. Reload the page if the form has changed." });
          return;
        }
        throw new Error(`Request failed with status ${res.status}`);
      }

      const json: unknown = await res.json();
      if (!receiptMatches(json, draft)) throw new Error("Submission was not accepted");
      setConfirmationMessage(json.message);
      if (offerMeasurementEnabled && draft.snapshot.meta_measurement_opt_in === true &&
          isPaidMetaOffer(draft.snapshot.utm_source, draft.snapshot.utm_medium)) {
        setMeasurementReceipt(json.submission_id);
      }
      try { clearPendingInquiry(window.sessionStorage, draft); } catch {
        // Durable acknowledgement is still success. A retained draft can safely replay.
      }
      dispatch({ type: "SUBMIT_SUCCESS" });
    } catch {
      dispatch({ type: "SUBMIT_ERROR", message: UNCERTAIN_INQUIRY_MESSAGE });
    } finally { busy.current = false; }
  }

  if (state.status === "success") {
    return <ConfirmationState message={confirmationMessage} measurementReceipt={measurementReceipt} />;
  }

  return (
    <div ref={formRef} className="mx-auto w-full max-w-xl rounded-lg border border-black/10 bg-white p-6 shadow-sm sm:p-8">
      {variant === "standalone" && (
        <h1 className="mb-6 text-2xl font-extrabold uppercase tracking-wide text-text sm:text-3xl">
          Get Your Cash Offer
        </h1>
      )}

      {pending && <p role="status" className="mb-6 text-sm text-text/70">{pendingAddressIncomplete
        ? "Your saved inquiry has an incomplete property address. Call us to check its status and provide the full address."
        : "Your submitted answers are locked while we confirm receipt. Retrying uses the same inquiry."}</p>}
      <fieldset disabled={!ready || blocked || pending !== null} className="flex flex-col gap-8">
        <PropertyContactSection state={state} dispatch={dispatch} />
        <hr className="border-black/10" />
        <MotivationTimelineSection state={state} dispatch={dispatch} />
        <hr className="border-black/10" />
        <ConditionOccupancySection state={state} dispatch={dispatch} />
        <hr className="border-black/10" />
        <ConsentSection state={state} dispatch={dispatch}
          showAdMeasurement={offerMeasurementEnabled && isPaidMetaOffer(state.utm_source, state.utm_medium)} />
      </fieldset>

      {state.status === "error" && state.submitErrorMessage && !pendingAddressIncomplete && (
        <div className="mt-6">
          <SubmitError message={state.submitErrorMessage} onRetry={handleSubmit} disabled={blocked || !ready} />
        </div>
      )}

      <div className="mt-8">
        {Object.values(state.errors).some(Boolean) && (
          <div role="alert" className="mb-4 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm text-primary">
            <p className="font-semibold">Please complete the required answers before submitting:</p>
            <ul className="mt-2 list-inside list-disc">
              {Object.entries(state.errors).filter(([, message]) => Boolean(message)).map(([field, message]) => (
                <li key={field}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!ready || blocked || pendingAddressIncomplete || state.status === "submitting"}
          className="w-full"
        >
          {state.status === "submitting" ? "Submitting..." : pending ? "Retry Saved Inquiry" : "Get My Offer"}
        </Button>
      </div>
    </div>
  );
}

export function GetOfferForm(props: GetOfferFormProps) {
  return (
    <Suspense fallback={null}>
      <GetOfferFormInner {...props} />
    </Suspense>
  );
}
