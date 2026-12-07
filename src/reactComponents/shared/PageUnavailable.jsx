// Shown in place of an editable page's content when there's nothing to show: either nobody has
// saved the page yet, or Firestore couldn't be reached. One message covers both, because it's
// true in both cases.
function PageUnavailable() {
  return <p>This page isn't available right now. Please refresh or check back later.</p>;
}

export default PageUnavailable;
