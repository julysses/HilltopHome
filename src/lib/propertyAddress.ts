import { hasJunkWords } from "./sellerInput";

export const PROPERTY_ADDRESS_ERROR =
  "Enter the property street address, city, two-letter state code, and ZIP code.";

export const propertyAddressFields = [
  { key: "property_street_address", label: "Property street address", placeholder: "123 Main St" },
  { key: "property_city", label: "Property city", placeholder: "Dallas" },
  { key: "property_state", label: "Property state", placeholder: "TX" },
  { key: "property_zip_code", label: "Property ZIP code", placeholder: "75201" },
] as const;

export type PropertyAddressKey = typeof propertyAddressFields[number]["key"];
type PropertyAddressParts = Partial<Record<PropertyAddressKey, string>>;

const stateCodes = new Set(
  "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "),
);
const clean = (value: string | undefined) => (value ?? "").trim().replace(/[ \t]+/g, " ");

export function validatePropertyAddress(parts: PropertyAddressParts): PropertyAddressParts {
  const street = clean(parts.property_street_address);
  const city = clean(parts.property_city);
  const state = clean(parts.property_state).toUpperCase();
  const zip = clean(parts.property_zip_code);
  const errors: PropertyAddressParts = {};
  if (!/^\d+[A-Z]?(?:-\d+)?(?: 1\/2)? [^\r\n]+$/i.test(street) || !/\p{L}/u.test(street.split(" ").slice(1).join(" ")) || street.length > 180 || hasJunkWords(street)) {
    errors.property_street_address = "Enter the property street number and name.";
  }
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u.test(city) || city.length > 80 || hasJunkWords(city)) {
    errors.property_city = "Enter the property city.";
  }
  if (!stateCodes.has(state)) errors.property_state = "Enter a valid two-letter state code, such as TX.";
  if (!/^\d{5}(?:-\d{4})?$/.test(zip) || zip.startsWith("00000")) {
    errors.property_zip_code = "Enter a valid ZIP code, such as 75201.";
  }
  return errors;
}

export function formatPropertyAddress(parts: PropertyAddressParts): string {
  return [
    clean(parts.property_street_address),
    clean(parts.property_city),
    `${clean(parts.property_state).toUpperCase()} ${clean(parts.property_zip_code)}`,
  ].join(", ");
}

export function isCompletePropertyAddress(address: unknown): boolean {
  if (typeof address !== "string") return false;
  const match = /^([^\r\n]+),[ \t]*([^,\r\n]+),[ \t]*([A-Za-z]{2})[ \t]+(\d{5}(?:-\d{4})?)$/.exec(address.trim());
  if (!match) return false;
  return Object.keys(validatePropertyAddress({
    property_street_address: match[1],
    property_city: match[2],
    property_state: match[3],
    property_zip_code: match[4],
  })).length === 0;
}
