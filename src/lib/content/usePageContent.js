// Page text for the editable pages, cached with TanStack Query.
//
// The whole pageContent collection is one query. src/index.jsx prefetches it when the site opens,
// so by the time a guest opens Our Story the text is usually already here. A page that opens
// before the prefetch finishes shares the same request instead of starting a second one.
//
// usePageContent(pageId) -> { body, status }
//   status "loading": no answer yet; body is null, so the page shows a placeholder rather than
//                     flashing the fallback and then swapping it.
//   status "ready":   body is the saved Markdown, or the fallback from ./pages/ when the page has
//                     never been saved or Firestore couldn't be reached.
import { queryOptions, useQuery } from "@tanstack/react-query";
import { loadAllPageContent, resolveBody } from "./pageContent";

export const pageContentQuery = queryOptions({
  queryKey: ["pageContent"],
  queryFn: loadAllPageContent,
  // Fetch once per browser tab. The admin save refreshes it with invalidateQueries.
  staleTime: Infinity,
  // Keep it even while no page is using it. The default throws it away after 5 minutes unused.
  gcTime: Infinity,
  // One retry, then show the fallback. The default (3, with waits) keeps the placeholder up for
  // several seconds when Firestore is unreachable.
  retry: 1,
});

export function usePageContent(pageId) {
  const { data, isPending } = useQuery(pageContentQuery);

  if (isPending) {
    return { body: null, status: "loading" };
  }
  // On an error data is undefined, so resolveBody returns the fallback.
  return { body: resolveBody(data?.[pageId], pageId), status: "ready" };
}
