// Load and save editable page content, edited on the hidden /admin page.
//
// Firestore: pageContent/{pageId}, one document per page. Its shape depends on the page's kind:
//   kind "text":  { body: string (Markdown), updatedAt, updatedBy }
//   kind "faq":   { items: [{ id, question, answer }], updatedAt, updatedBy }   (answers are Markdown)
// updatedAt is set by the server on save; updatedBy is the email of the admin who saved.
// The console rules let anyone read and only admins write, and allow exactly these fields.
//
// Which pages are editable, and their kind, is in ./pages/. There's no fallback text: a page
// nobody has saved has no content.
import { collection, doc, getDoc, getDocs, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase";
import { PAGE_CONTENT } from "./pages";

export { PAGE_CONTENT };

// The console rules require body.size() < 20000, so the editor stops one character short of that.
export const MAX_BODY_LENGTH = 19999;

function pageRef(pageId) {
  return doc(db, "pageContent", pageId);
}

// { body, updatedAt, updatedBy } or null when nothing has been saved for this page yet.
export async function loadPageContent(pageId) {
  const snap = await getDoc(pageRef(pageId));
  return snap.exists() ? snap.data() : null;
}

// Every saved page in one request: { pageId: savedDoc }. Pages nobody has saved yet are simply
// missing. The site prefetches this at startup (see usePageContent.js).
//
// Offline, Firestore's getDocs doesn't fail: it answers from its local cache, which here is empty,
// and that would look exactly like "nothing saved". A cached answer therefore counts as a failed
// load, so the site shows its connection notice instead.
export async function loadAllPageContent() {
  const snapshot = await getDocs(collection(db, "pageContent"));
  if (snapshot.metadata.fromCache) {
    throw new Error("Couldn't reach Firestore (answered from the offline cache).");
  }
  return Object.fromEntries(snapshot.docs.map(d => [d.id, d.data()]));
}

// A text page.
export function savePageContent(pageId, body, email) {
  return setDoc(pageRef(pageId), {
    body,
    updatedAt: serverTimestamp(),
    updatedBy: email,
  });
}

// An FAQ page. Only id, question and answer are kept from each entry, so nothing else can reach
// Firestore by accident.
export function saveFaqItems(pageId, items, email) {
  return setDoc(pageRef(pageId), {
    items: items.map(({ id, question, answer }) => ({ id, question, answer })),
    updatedAt: serverTimestamp(),
    updatedBy: email,
  });
}

// What's saved for a page, by kind, or null when there's nothing to show:
//   kind "text": the body string, or null when it's missing or only whitespace.
//   kind "faq":  the items array (empty if an admin deleted every entry), or null when the page
//                has never been saved.
export function readSavedContent(savedDoc, pageId) {
  const page = PAGE_CONTENT[pageId];
  if (!page) {
    throw new Error(`Unknown page: ${pageId}`);
  }
  if (page.kind === "faq") {
    return Array.isArray(savedDoc?.items) ? savedDoc.items : null;
  }
  const body = savedDoc?.body;
  return typeof body === "string" && body.trim() !== "" ? body : null;
}
