import { RadioGroup } from "@/components/ui/RadioGroup";
import { TextField } from "@/components/ui/TextField";
import { PRICE_RANGES } from "@/lib/constants";
import { propertyAddressFields } from "@/lib/propertyAddress";
import type { FormAction } from "./formReducer";
import type { FormState } from "./types";

export function PropertyContactSection({
  state,
  dispatch,
}: {
  state: FormState;
  dispatch: React.Dispatch<FormAction>;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-extrabold uppercase tracking-wide text-text">
        Tell Us About The Property
      </h2>
      {state.property_address ? (
        <TextField id="property_address" label="Submitted property address" value={state.property_address} readOnly />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {propertyAddressFields.map(({ key, label, placeholder }) => (
            <div key={key} className={key === "property_street_address" ? "sm:col-span-2" : undefined}>
              <TextField
                id={key}
                label={label}
                placeholder={placeholder}
                value={state[key] ?? ""}
                error={state.errors[key]}
                required
                autoComplete="off"
                maxLength={key === "property_state" ? 2 : key === "property_zip_code" ? 10 : undefined}
                onChange={event => dispatch({ type: "SET_FIELD", field: key, value: event.target.value })}
              />
            </div>
          ))}
        </div>
      )}
      <TextField
        id="first_name"
        label="Your First Name"
        required
        value={state.first_name}
        error={state.errors.first_name}
        onChange={(e) => dispatch({ type: "SET_FIELD", field: "first_name", value: e.target.value })}
        autoComplete="given-name"
      />
      <TextField
        id="last_name"
        label="Your Last Name"
        required
        value={state.last_name}
        error={state.errors.last_name}
        onChange={(e) => dispatch({ type: "SET_FIELD", field: "last_name", value: e.target.value })}
        autoComplete="family-name"
      />
      <TextField
        id="phone"
        label="Best Phone Number"
        required
        type="tel"
        value={state.phone}
        error={state.errors.phone}
        onChange={(e) => dispatch({ type: "SET_FIELD", field: "phone", value: e.target.value })}
        autoComplete="tel"
      />
      <TextField
        id="email"
        label="Email"
        required
        type="email"
        value={state.email}
        error={state.errors.email}
        onChange={(e) => dispatch({ type: "SET_FIELD", field: "email", value: e.target.value })}
        autoComplete="email"
      />
      <RadioGroup
        name="expected_range"
        legend="What price range are you expecting? (optional)"
        options={PRICE_RANGES}
        value={state.expected_range}
        onChange={(value) => dispatch({ type: "SET_FIELD", field: "expected_range", value })}
      />
    </div>
  );
}
