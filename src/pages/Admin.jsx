// Hidden /admin page: approved Google accounts edit page content stored in Firestore. Each page in
// PAGE_CONTENT has a kind: "text" pages are one Markdown box, "faq" pages (Q+A) a list of entries.
// Not linked from the Navbar, and loaded lazily (see App.jsx). Hiding the route is not the
// security: the console rules decide who is an admin and who can write pageContent.
//
// State:
//   authStatus  "checking"    waiting for Firebase to restore any earlier sign-in
//               "signedOut"   show the sign-in button
//               "verifying"   signed in; asking Firestore whether this account is an admin
//               "checkFailed" that check couldn't reach Firestore (offline); offer Try again
//               "admin"       show the editor
//               A non-admin is signed straight back out, with authNotice explaining why.
//   user        the Firebase user, for the email shown and saved as updatedBy
//   pageId      which PAGE_CONTENT page is being edited
//   drafts      { pageId: draft } only for pages the admin has changed: a string for text pages,
//               an items array for FAQ pages. A page with no draft shows the saved content, so
//               nothing has to be copied into state when data loads.
//   openPanel   null | "help" | "preview": which modal is open (one value, never both)
//   faqErrorsShownFor  the pageId where Save was blocked by missing questions or answers. Errors
//               show only after that, then update live as the admin fixes them (like RSVP).
//
// Saved text comes from the shared pageContent query (TanStack Query), refetched when the editor
// opens so an admin never edits an old copy. Saving refreshes that query for every page.
import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { auth, signIn, signOut, checkIsAdmin } from "../lib/admin/adminAuth";
import {
  PAGE_CONTENT,
  MAX_BODY_LENGTH,
  readSavedContent,
  savePageContent,
  saveFaqItems,
} from "../lib/content/pageContent";
import { faqItemsEqual, validateFaqItems } from "../lib/content/faqItems";
import { pageContentQuery } from "../lib/content/usePageContent";
import SiteFrame from "../reactComponents/layout/SiteFrame";
import ContentWrapper from "../reactComponents/layout/ContentWrapper";
import MarkdownContent from "../reactComponents/shared/MarkdownContent";
import FaqList from "../reactComponents/shared/FaqList";
import Modal from "../reactComponents/shared/Modal";
import SignInPanel from "../reactComponents/admin/SignInPanel";
import EditorFooter from "../reactComponents/admin/EditorFooter";
import FaqEditor from "../reactComponents/admin/FaqEditor";
import FormatHelp from "../reactComponents/admin/FormatHelp";

const PAGE_IDS = Object.keys(PAGE_CONTENT);
const CARD = "w-[min(95vw,48rem)] rounded-lg bg-white p-6 text-black";
const BUTTON = "rounded border border-gray-300 bg-white px-3 py-1 text-black hover:bg-gray-100";

function saveErrorMessage(error) {
  return error?.code === "permission-denied"
    ? "This account isn't an admin."
    : "Couldn't save. Check your connection and try again.";
}

function Spinner({ label }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-8">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-black" />
      <div className="text-sm">{label}</div>
    </div>
  );
}

function Admin() {
  const queryClient = useQueryClient();
  const [authStatus, setAuthStatus] = useState("checking");
  const [authNotice, setAuthNotice] = useState(null);
  const [user, setUser] = useState(null);
  const [pageId, setPageId] = useState(PAGE_IDS[0]);
  const [drafts, setDrafts] = useState({});
  const [openPanel, setOpenPanel] = useState(null);
  const [faqErrorsShownFor, setFaqErrorsShownFor] = useState(null);

  // Signed in, but only an admin may stay signed in.
  const verifyAdmin = useCallback(async () => {
    setAuthStatus("verifying");
    try {
      if (await checkIsAdmin()) {
        setAuthNotice(null);
        setAuthStatus("admin");
      } else {
        setAuthNotice("This account isn't authorized.");
        await signOut(); // onAuthStateChanged below then switches to "signedOut"
      }
    } catch {
      setAuthStatus("checkFailed");
    }
  }, []);

  // Firebase calls this on page load (restoring an earlier sign-in, or null) and on every sign-in
  // and sign-out. It returns its own unsubscribe function, which is the effect's cleanup.
  useEffect(() => onAuthStateChanged(auth, firebaseUser => {
    setUser(firebaseUser);
    if (firebaseUser) {
      verifyAdmin();
    } else {
      setAuthStatus("signedOut");
    }
  }), [verifyAdmin]);

  const isAdmin = authStatus === "admin";

  // staleTime 0 overrides the site's "fetch once" setting for this page only, so opening the editor
  // always fetches the latest saved text.
  const { data, isError, isFetching } = useQuery({ ...pageContentQuery, staleTime: 0, enabled: isAdmin });

  // Saving waits for the refreshed text before finishing, so "Unsaved" never flickers back.
  const saveMutation = useMutation({
    mutationFn: ({ pageId: savedPageId, kind: savedKind, content: savedContent }) =>
      savedKind === "faq"
        ? saveFaqItems(savedPageId, savedContent, user.email)
        : savePageContent(savedPageId, savedContent, user.email),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pageContentQuery.queryKey }),
  });

  const { kind, title } = PAGE_CONTENT[pageId];
  const isFaq = kind === "faq";
  const savedDoc = data?.[pageId];
  // A page that has never been saved opens with an empty editor.
  const savedContent = readSavedContent(savedDoc, pageId) ?? (isFaq ? [] : "");
  const draft = drafts[pageId];
  const content = draft ?? savedContent;
  const isDirty =
    draft !== undefined && (isFaq ? !faqItemsEqual(draft, savedContent) : draft !== savedContent);
  const faqErrors = isFaq && faqErrorsShownFor === pageId ? validateFaqItems(content) : [];

  function setDraft(newContent) {
    setDrafts(prev => ({ ...prev, [pageId]: newContent }));
  }

  function handleSave() {
    // Every entry needs a question and an answer. Nothing is saved until they do.
    if (isFaq && validateFaqItems(content).length > 0) {
      setFaqErrorsShownFor(pageId);
      return;
    }
    saveMutation.mutate({ pageId, kind, content });
  }

  // Warn before closing or reloading the tab with unsaved text. (Navbar links inside the site
  // don't trigger this; BrowserRouter can't block them.)
  useEffect(() => {
    if (!isDirty) {
      return;
    }
    function warn(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function handleSignIn() {
    setAuthNotice(null);
    signIn().catch(err => {
      // Closing the Google pop-up isn't an error worth showing.
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        setAuthNotice("Sign-in didn't finish. Please try again.");
      }
    });
  }

  function handleSignOut() {
    if (isDirty && !window.confirm("You have unsaved changes. Sign out anyway?")) {
      return;
    }
    setDrafts({});
    signOut();
  }

  const savingThisPage = saveMutation.variables?.pageId === pageId;
  let saveState = "idle";
  if (saveMutation.isPending) {
    saveState = "saving";
  } else if (saveMutation.isError && savingThisPage) {
    saveState = "error";
  } else if (saveMutation.isSuccess && savingThisPage && !isDirty) {
    saveState = "saved";
  }

  if (authStatus === "checking" || authStatus === "verifying") {
    return <div className={CARD}><Spinner label="Checking access…" /></div>;
  }

  if (authStatus === "signedOut") {
    return <div className={CARD}><SignInPanel onSignIn={handleSignIn} notice={authNotice} /></div>;
  }

  if (authStatus === "checkFailed") {
    return (
      <div className={`${CARD} flex flex-col items-center gap-4 text-center`}>
        <p role="alert">Couldn't check access. Check your connection and try again.</p>
        <div className="flex gap-2">
          <button type="button" onClick={verifyAdmin} className={BUTTON}>Try again</button>
          <button type="button" onClick={handleSignOut} className={BUTTON}>Sign out</button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${CARD} mb-10`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm">Signed in as {user?.email}</span>
        <button type="button" onClick={handleSignOut} className={BUTTON}>Sign out</button>
      </div>

      <label className="mb-3 flex items-center gap-2">
        <span className="font-bold">Page</span>
        <select
          value={pageId}
          onChange={e => setPageId(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1"
        >
          {PAGE_IDS.map(id => (
            <option key={id} value={id}>{PAGE_CONTENT[id].title}</option>
          ))}
        </select>
      </label>

      {data === undefined ? (
        isError && !isFetching ? (
          // Never show an empty editor here: saving it would overwrite the real content.
          <p role="alert" className="text-red-700">
            Couldn't load the current text. Reload the page to try again.
          </p>
        ) : (
          <Spinner label="Loading the current text…" />
        )
      ) : (
        <>
          {isFaq ? (
            <FaqEditor items={content} errors={faqErrors} onChange={setDraft} />
          ) : (
            <textarea
              value={content}
              onChange={e => setDraft(e.target.value)}
              maxLength={MAX_BODY_LENGTH}
              rows={16}
              aria-label={`${title} text`}
              className="w-full rounded border border-gray-400 p-3 leading-relaxed"
            />
          )}
          <EditorFooter
            lastEdited={savedDoc ? { by: savedDoc.updatedBy, at: savedDoc.updatedAt?.toDate?.() } : null}
            isDirty={isDirty}
            saveState={saveState}
            saveError={saveErrorMessage(saveMutation.error)}
            onHelp={() => setOpenPanel("help")}
            onPreview={() => setOpenPanel("preview")}
            onSave={handleSave}
          />
        </>
      )}

      <Modal open={openPanel === "help"} onClose={() => setOpenPanel(null)} title="Formatting help">
        <FormatHelp />
      </Modal>

      <Modal
        open={openPanel === "preview"}
        onClose={() => setOpenPanel(null)}
        title={`Preview: ${title} (not saved)`}
        fullScreen
      >
        {/* The same frame as the real site (background, Navbar, spacing), at full window size, so
            the content lands exactly where it will on the page.
            Clicks on links and on the Navbar are swallowed in the capture phase (before they reach
            them), so nothing can navigate away from the draft. Other clicks still work, so the Q+A
            +/− buttons open their answers. Not `inert`: that would also block the mouse wheel, and
            long content couldn't be scrolled inside the arch. */}
        <div
          onClickCapture={e => {
            if (e.target.closest("a, [data-site-nav]")) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
        >
          <SiteFrame>
            <ContentWrapper title={title}>
              {isFaq ? <FaqList items={content} /> : <MarkdownContent markdown={content} />}
            </ContentWrapper>
          </SiteFrame>
        </div>
      </Modal>
    </div>
  );
}

export default Admin;
