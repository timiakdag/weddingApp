// A small notice under the menu, on every page, when the page content couldn't be loaded at
// startup (usually: the guest is offline). It tells the guest straight away, on whatever page
// they're on, instead of letting them find out by opening a page that can't load.
// A solid white box rather than plain text, so it's readable even over the flowers.
import { usePageContentFailed } from "../../lib/content/usePageContent";

function ConnectionNotice() {
  if (!usePageContentFailed()) {
    return null;
  }
  return (
    <div className="flex justify-center px-4">
      <p role="alert" className="rounded bg-white px-4 py-2 text-center text-sm text-black shadow">
        We couldn't connect. Please refresh the page.
      </p>
    </div>
  );
}

export default ConnectionNotice;
