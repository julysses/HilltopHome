"use client";

import { CONFIRMATION_MESSAGE } from "@/lib/constants";
import { useEffect } from "react";
import { trackLeadEvent } from "@/components/analytics/trackLeadEvent";

export function ConfirmationState({ message, measurementReceipt }: { message?: string; measurementReceipt?: string }) {
  useEffect(() => {
    const dataset = process.env.NEXT_PUBLIC_META_OFFER_DATASET_ID;
    if (dataset && measurementReceipt) {
      void trackLeadEvent(dataset, measurementReceipt).catch(() => { /* Measurement never changes an inquiry confirmation. */ });
    }
  }, [measurementReceipt]);

  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-2xl font-extrabold text-white">
        ✓
      </div>
      <h2 className="text-xl font-extrabold uppercase tracking-wide text-text">
        Thanks — We&apos;ve Got Your Info
      </h2>
      <p className="max-w-sm text-text/70">{message || CONFIRMATION_MESSAGE}</p>
    </div>
  );
}
