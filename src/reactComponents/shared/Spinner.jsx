// A loading spinner for guest pages (white, for the red background).
function Spinner() {
  return (
    <div role="status" aria-label="Loading" className="flex justify-center py-8">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-white" />
    </div>
  );
}

export default Spinner;
