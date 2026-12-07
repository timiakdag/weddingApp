// Page content for the editable pages, cached with TanStack Query.
//
// The whole pageContent collection is one query. src/index.jsx prefetches it when the site opens,
// so by the time a guest opens a page the content is usually already here. A page that opens
// before the prefetch finishes shares the same request instead of starting a second one.
//
// usePageContent(pageId) -> { content, status }
//   status "loading": no answer yet; content is null.
//   status "ready":   content is the saved body (text pages) or items array (FAQ pages).
//   status "empty":   nothing has been saved for this page (or an FAQ list with no entries).
//   status "error":   Firestore couldn't be reached. ConnectionNotice tells the guest too.
// Pages show the same "isn't available" message for "empty" and "error".
import { queryOptions, useQuery } from "@tanstack/react-query";
import { loadAllPageContent, readSavedContent } from "./pageContent";

export const pageContentQuery = queryOptions({
  queryKey: ["pageContent"],
  queryFn: loadAllPageContent,
  // Fetch once per browser tab. The admin save refreshes it with invalidateQueries.
  staleTime: Infinity,
  // Keep it even while no page is using it. The default throws it away after 5 minutes unused.
  gcTime: Infinity,
  // One retry, then report the error. The default (3, with waits) keeps the spinner up for
  // several seconds when Firestore is unreachable.
  retry: 1,
});

export function usePageContent(pageId) {
  const { data, isPending, isError } = useQuery(pageContentQuery);

  if (isPending) {
    return { content: null, status: "loading" };
  }
  if (isError) {
    return { content: null, status: "error" };
  }
  const content = readSavedContent(data[pageId], pageId);
  const isEmpty = content === null || (Array.isArray(content) && content.length === 0);
  return { content, status: isEmpty ? "empty" : "ready" };
}

// True when the startup fetch failed. Used by ConnectionNotice.
export function usePageContentFailed() {
  return useQuery(pageContentQuery).isError;
}
