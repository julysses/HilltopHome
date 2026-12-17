import type { FormState } from "./types";
import { isCompletePropertyAddress, PROPERTY_ADDRESS_ERROR, validatePropertyAddress } from "../../../lib/propertyAddress";
import { validateSellerContact } from "../../../lib/sellerInput";

export function validatePropertyContact(state: FormState): Record<string, string> {
  const errors: Record<string, string> = state.property_address
    ? (isCompletePropertyAddress(state.property_address) ? {} : { property_address: PROPERTY_ADDRESS_ERROR })
    : validatePropertyAddress(state);
  return { ...errors, ...validateSellerContact(state) };
}

export function validateMotivationTimeline(state: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!state.motivation) {
    errors.motivation = "Please select a reason.";
  }
  if (state.seller_pilot) {
    if (!["yes", "no"].includes(state.listing_status ?? "")) errors.listing_status = "Select whether the property is listed.";
    if (!["14d", "30d", "1_3mo", "3_6mo"].includes(state.sale_window ?? "")) errors.sale_window = "Select a selling timeline.";
  } else if (!state.timeline) {
    errors.timeline = "Please choose a timeline.";
  }
  return errors;
}

export function validateConditionOccupancy(state: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!state.condition) {
    errors.condition = "Please select a condition.";
  }
  if (!state.occupancy) {
    errors.occupancy = "Please select occupancy status.";
  }
  return errors;
}

export function validateConsent(_state: FormState): Record<string, string> {
  // Consent is optional; preserve false in the payload for personal follow-up.
  return {};
}

export function validateAll(state: FormState): Record<string, string> {
  return {
    ...validatePropertyContact(state),
    ...validateMotivationTimeline(state),
    ...validateConditionOccupancy(state),
    ...validateConsent(state),
  };
}
