import { RadioGroup } from "@/components/ui/RadioGroup";
import { MOTIVATIONS, TIMELINES } from "@/lib/constants";
import type { FormAction } from "./formReducer";
import type { FormState } from "./types";

export function MotivationTimelineSection({
  state,
  dispatch,
}: {
  state: FormState;
  dispatch: React.Dispatch<FormAction>;
}) {
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-extrabold uppercase tracking-wide text-text">
        Why Are You Looking To Sell?
      </h2>
      <RadioGroup
        name="motivation"
        legend="Why are you looking to sell?"
        options={MOTIVATIONS}
        value={state.motivation}
        onChange={(value) => dispatch({ type: "SET_FIELD", field: "motivation", value })}
        error={state.errors.motivation}
      />
      {state.seller_pilot ? <>
        <RadioGroup name="listing_status" legend="Is the property currently listed with an agent?"
          options={[{value:"no",label:"No"},{value:"yes",label:"Yes"}]}
          value={state.listing_status ?? ""}
          onChange={value => dispatch({type:"SET_FIELD",field:"listing_status",value})}
          error={state.errors.listing_status} />
        <RadioGroup name="sale_window" legend="How soon would you like to sell?"
          options={[{value:"14d",label:"Within 2 weeks"},{value:"30d",label:"15–30 days"},
            {value:"1_3mo",label:"1–3 months"},{value:"3_6mo",label:"3–6 months"}]}
          value={state.sale_window ?? ""}
          onChange={value => dispatch({type:"SET_FIELD",field:"sale_window",value})}
          error={state.errors.sale_window} />
      </> : <RadioGroup
        name="timeline"
        legend="When do you need to close?"
        options={TIMELINES}
        value={state.timeline}
        onChange={(value) => dispatch({ type: "SET_FIELD", field: "timeline", value })}
        error={state.errors.timeline}
      />}
    </div>
  );
}
