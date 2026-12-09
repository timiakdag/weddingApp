// The admin "Guest responses" tab's data, with TanStack Query.
//
// useResponsesExport(email) -> {
//   status          "loading" | "ready" | "error"
//   errorCode       the Firestore error code when status is "error" (e.g. "permission-denied")
//   responseCount   how many parties have responded
//   lastExport      { exportedAt, exportedBy, latestResponseAt, responseCount } or null
//   changedCount    responses new or changed since lastExport (all of them before the first)
//   download()      fetch fresh responses, save the file, then record the download
//   downloadStatus  "idle" | "pending" | "success" | "error"
//   refresh()       check Firestore again; isRefreshing while it does
// }
//
// Both queries use staleTime 0, so opening the tab always shows current numbers. They're only
// used by this tab, so they load when it opens, not at sign-in.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { loadAllResponses, loadLastExport, saveLastExport } from "./responses";
import { buildWorkbookSheets, countChangedSince, exportFileName, latestResponseTime } from "./responsesExport";
import { downloadWorkbook } from "./writeWorkbook";

const responsesQuery = { queryKey: ["admin", "responses"], queryFn: loadAllResponses, staleTime: 0, retry: 1 };
const lastExportQuery = { queryKey: ["admin", "lastExport"], queryFn: loadLastExport, staleTime: 0, retry: 1 };

export function useResponsesExport(email) {
  const queryClient = useQueryClient();
  const responses = useQuery(responsesQuery);
  const lastExport = useQuery(lastExportQuery);

  const downloadMutation = useMutation({
    mutationFn: async () => {
      // Fetch again rather than reuse what's on screen, so the file includes anything submitted
      // since the tab opened.
      const fresh = await queryClient.query(responsesQuery);
      await downloadWorkbook(exportFileName(new Date()), buildWorkbookSheets(fresh));
      // Recorded only after the file was made. The epoch fallback only applies if no response has
      // a time (the rules need a timestamp); every RSVP save sets one.
      await saveLastExport({
        email,
        latestResponseAt: latestResponseTime(fresh) ?? new Date(0),
        responseCount: fresh.length,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: lastExportQuery.queryKey }),
  });

  function refresh() {
    responses.refetch();
    lastExport.refetch();
  }

  // An error wins over "still loading": if one query failed, waiting on the other won't help.
  const failed = responses.error ?? lastExport.error;
  let status = "ready";
  if (failed) {
    status = "error";
  } else if (responses.isPending || lastExport.isPending) {
    status = "loading";
  }

  return {
    status,
    errorCode: failed?.code ?? null,
    responseCount: responses.data?.length ?? 0,
    lastExport: lastExport.data ?? null,
    changedCount: countChangedSince(responses.data ?? [], lastExport.data?.latestResponseAt ?? null),
    download: () => downloadMutation.mutate(),
    downloadStatus: downloadMutation.status,
    refresh,
    isRefreshing: responses.isFetching || lastExport.isFetching,
  };
}
