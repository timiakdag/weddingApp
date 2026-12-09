// The admin "Guest responses" tab: how many parties have responded, when the responses were last
// downloaded (shared by all admins), what's new since, and a button to download them as an Excel
// file. The data and the download come from useResponsesExport; this file only displays them.
//
// Props:
//   userEmail  recorded as the admin who downloaded
import { useResponsesExport } from "../../lib/rsvp/admin/useResponsesExport";
import Spinner from "../../reactComponents/shared/Spinner";

const BUTTON =
  "rounded border border-gray-300 bg-white px-3 py-1 text-black enabled:hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed";

function formatTime(date) {
  return date ? date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "an unknown time";
}

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

function ResponsesDownload({ userEmail }) {
  const {
    status,
    errorCode,
    responseCount,
    lastExport,
    changedCount,
    download,
    downloadStatus,
    refresh,
    isRefreshing,
  } = useResponsesExport(userEmail);

  if (status === "loading") {
    return <Spinner onLight label="Loading responses…" />;
  }

  if (status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-red-700">
          {errorCode === "permission-denied"
            ? "This account isn't an admin."
            : "Couldn't load responses. Check your connection and try again."}
        </p>
        <button type="button" onClick={refresh} disabled={isRefreshing} className={BUTTON}>
          {isRefreshing ? "Checking…" : "Try again"}
        </button>
      </div>
    );
  }

  const isDownloading = downloadStatus === "pending";

  return (
    <div className="flex flex-col gap-4">
      <p>
        {responseCount === 0
          ? "No responses yet."
          : `${plural(responseCount, "party has", "parties have")} responded.`}
      </p>

      {responseCount > 0 && (
        <div>
          {lastExport ? (
            <>
              <p>
                Last downloaded {formatTime(lastExport.exportedAt)} by {lastExport.exportedBy} (
                {plural(lastExport.responseCount, "response", "responses")}).
              </p>
              {changedCount > 0 ? (
                <p className="font-bold">{changedCount} new or changed since then.</p>
              ) : (
                <p className="text-gray-600">Nothing new since the last download.</p>
              )}
            </>
          ) : (
            <p>Not downloaded yet.</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={download}
          disabled={responseCount === 0 || isDownloading}
          className={BUTTON}
        >
          {isDownloading ? "Preparing file…" : "Download Excel file"}
        </button>
        <button type="button" onClick={refresh} disabled={isRefreshing || isDownloading} className={BUTTON}>
          {isRefreshing ? "Checking…" : "Refresh"}
        </button>
      </div>

      {downloadStatus === "error" && (
        <p role="alert" className="text-red-700">
          Couldn&apos;t make the file. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

export default ResponsesDownload;
