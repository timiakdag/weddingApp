// Hidden /admin page: approved Google accounts edit page content stored in Firestore, and download
// the guests' RSVP responses. Not linked from the Navbar, and loaded lazily (see router.jsx).
// Hiding the route is not the security: the console rules decide who is an admin and what they
// can read and write.
//
// This file handles sign-in, the two tabs, and everything that must outlive a tab being hidden.
// The tabs themselves are ContentEditor.jsx and ResponsesDownload.jsx.
//
// State:
//   authStatus  "checking"    waiting for Firebase to restore any earlier sign-in
//               "signedOut"   show the sign-in button
//               "verifying"   signed in; asking Firestore whether this account is an admin
//               "checkFailed" that check couldn't reach Firestore (offline); offer Try again
//               "admin"       show the editor
//               A non-admin is signed straight back out, with authNotice explaining why.
//   user        the Firebase user, for the email shown and saved as updatedBy
//   section     "content" | "responses": which tab is showing
//   pageId      which PAGE_CONTENT page is being edited
//   drafts      { pageId: draft } for pages the admin has changed (see ContentEditor.jsx). Kept
//               here, not in the editor, so they survive the editor being hidden.
//
// Saved text comes from the shared pageContent query (TanStack Query), refetched when the page
// opens so an admin never edits an old copy. Saving refreshes that query for every page.
//
// Unsaved drafts on any page are protected three ways: leaving for another page of the site
// (Navbar, Back button) asks first (useBlocker), closing or reloading the tab asks first
// (beforeunload), and Sign out asks first.
import { useCallback, useEffect, useState } from "react";
import { useBlocker } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { useQuery } from "@tanstack/react-query";
import { auth, signIn, signOut, checkIsAdmin } from "../../lib/admin/adminAuth";
import { PAGE_CONTENT } from "../../lib/content/pageContent";
import { unsavedPageIds } from "../../lib/content/admin/drafts";
import { pageContentQuery } from "../../lib/content/usePageContent";
import Spinner from "../../reactComponents/shared/Spinner";
import SignInPanel from "../../reactComponents/admin/SignInPanel";
import ContentEditor from "./ContentEditor";
import ResponsesDownload from "./ResponsesDownload";

// self-start: SiteFrame's content row is a fixed-height flex row, which would otherwise stretch the
// card to exactly its height, so taller content spilled out below the white card. With it, the card
// is as tall as its content, and the row scrolls when that's taller than the window.
const CARD = "w-[min(95vw,48rem)] self-start rounded-lg bg-white p-6 text-black";
const BUTTON = "rounded border border-gray-300 bg-white px-3 py-1 text-black hover:bg-gray-100";
const TAB = "-mb-px border-b-2 px-3 py-2";
const TAB_SELECTED = "border-black font-bold";
const TAB_OTHER = "border-transparent text-gray-600 hover:text-black";

function Admin() {
  const [authStatus, setAuthStatus] = useState("checking");
  const [authNotice, setAuthNotice] = useState(null);
  const [user, setUser] = useState(null);
  const [section, setSection] = useState("content");
  const [pageId, setPageId] = useState(Object.keys(PAGE_CONTENT)[0]);
  const [drafts, setDrafts] = useState({});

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

  const unsaved = unsavedPageIds(drafts, data);
  const hasUnsaved = unsaved.length > 0;
  const unsavedTitles = unsaved.map(id => PAGE_CONTENT[id].title).join(", ");
  const leaveMessage = `You have unsaved changes on ${unsavedTitles}. Leave this page anyway?`;
  const signOutMessage = `You have unsaved changes on ${unsavedTitles}. Sign out anyway?`;

  // Leaving for another page of the site (a Navbar link, the Back button) would remove this page
  // and its drafts without the browser noticing, so beforeunload can't catch it. The router asks
  // us first instead: while hasUnsaved is true, a navigation is held as "blocked" until we
  // proceed or reset it.
  const blocker = useBlocker(hasUnsaved);
  useEffect(() => {
    if (blocker.state !== "blocked") {
      return;
    }
    if (window.confirm(leaveMessage)) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker, leaveMessage]);

  // Closing or reloading the tab leaves the whole site, which only beforeunload sees. Browsers show
  // their own wording here, not ours.
  useEffect(() => {
    if (!hasUnsaved) {
      return;
    }
    function warn(event) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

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
    if (hasUnsaved && !window.confirm(signOutMessage)) {
      return;
    }
    setDrafts({});
    signOut();
  }

  if (authStatus === "checking" || authStatus === "verifying") {
    return <div className={CARD}><Spinner onLight label="Checking access…" /></div>;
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

      {/* Switching tabs hides the other one completely (it unmounts). That's safe for the
          editor, because its drafts live here in Admin. */}
      <div className="mb-4 flex border-b border-gray-300">
        <button
          type="button"
          aria-pressed={section === "content"}
          onClick={() => setSection("content")}
          className={`${TAB} ${section === "content" ? TAB_SELECTED : TAB_OTHER}`}
        >
          Edit content{hasUnsaved && <span className="ml-1 text-amber-700">● Unsaved</span>}
        </button>
        <button
          type="button"
          aria-pressed={section === "responses"}
          onClick={() => setSection("responses")}
          className={`${TAB} ${section === "responses" ? TAB_SELECTED : TAB_OTHER}`}
        >
          Guest responses
        </button>
      </div>

      {section === "content" ? (
        <ContentEditor
          pageId={pageId}
          setPageId={setPageId}
          drafts={drafts}
          setDrafts={setDrafts}
          savedDocs={data}
          loadFailed={isError && !isFetching}
          userEmail={user?.email}
        />
      ) : (
        <ResponsesDownload userEmail={user?.email} />
      )}
    </div>
  );
}

export default Admin;
