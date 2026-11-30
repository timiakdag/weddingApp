import { Fragment } from "react";

// A list of rows, each with a label and Yes/No buttons. Used for the RSVP party list.
//
// Presentational only: the parent owns the answers and decides which rows are invalid
// (see lib/rsvp/rsvpFormValidation.js). This component just displays that.
//
// Props:
//  items          -> [{ id, label }]
//  values         -> { [id]: "yes" | "no" | null }
//  onChange       -> (id, "yes" | "no") => void
//  required       -> true marks every row with * as a required answer
//  invalidIds     -> ids whose Yes/No text shows in red
//  errorMessage   -> shown in white under the list, or null for none
//  renderAfterRow -> optional (id) => JSX rendered under that row. Use col-span-2 to span the
//                    full width of the grid.

const OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

function ChoiceListBinary({
  items,
  values,
  onChange,
  required = false,
  invalidIds = [],
  errorMessage = null,
  renderAfterRow,
}) {
  return (
    <>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2">
        {items.map(item => {
          const invalid = invalidIds.includes(item.id);
          return (
            <Fragment key={item.id}>
              <div className="text-right break-words">{item.label}</div>

              {/* radiogroup tells screen readers this is one answer with two choices, and carries
                  the required/invalid state that the * and red text show visually. */}
              <div
                role="radiogroup"
                aria-label={item.label}
                aria-required={required || undefined}
                aria-invalid={invalid || undefined}
                className="flex items-center gap-2"
              >
                {OPTIONS.map(option => {
                  const selected = values[item.id] === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onChange(item.id, option.value)}
                      className={`px-3 py-1 border rounded transition
                      ${invalid ? "text-red-600" : "text-black"}
                      ${selected
                        ? "bg-blue-200 border-blue-400"
                        : "bg-white border-gray-300 hover:bg-gray-100"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
                {required && <span aria-hidden="true">*</span>}
              </div>

              {renderAfterRow?.(item.id)}
            </Fragment>
          );
        })}
      </div>

      {errorMessage && (
        <p role="alert" className="mt-3 text-white">
          {errorMessage}
        </p>
      )}
    </>
  );
}

export default ChoiceListBinary;
