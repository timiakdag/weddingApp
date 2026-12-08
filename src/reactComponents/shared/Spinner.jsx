// A loading spinner. White by default, for the red site background.
// Props:
//   label    optional text shown under the spinner (also its accessible name).
//   onLight  true on a white background (the admin card): the spinning edge turns black.
function Spinner({ label, onLight = false }) {
  const edge = onLight ? "border-t-black" : "border-t-white";
  return (
    <div
      role="status"
      aria-label={label ? undefined : "Loading"}
      className="flex flex-col items-center gap-3 py-8"
    >
      <div className={`h-8 w-8 animate-spin rounded-full border-4 border-gray-300 ${edge}`} />
      {label && <div className="text-sm">{label}</div>}
    </div>
  );
}

export default Spinner;
