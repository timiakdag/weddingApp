// Load and save editable page text, edited on the hidden /admin page.
//
// Firestore: pageContent/{pageId}, one document per page
// {
//   body: string,                 // Markdown
//   updatedAt: Timestamp,         // set by the server on save
//   updatedBy: string,            // email of the admin who saved
// }
// The console rules let anyone read and only admins write, and allow exactly these three fields.
//
// Which pages are editable, and their fallback text, is in ./pages/.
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

// Every saved page in one request: { pageId: { body, updatedAt, updatedBy } }. Pages nobody has
// saved yet are simply missing. The site prefetches this at startup (see usePageContent.js).
export async function loadAllPageContent() {
  const snapshot = await getDocs(collection(db, "pageContent"));
  return Object.fromEntries(snapshot.docs.map(d => [d.id, d.data()]));
}

export function savePageContent(pageId, body, email) {
  return setDoc(pageRef(pageId), {
    body,
    updatedAt: serverTimestamp(),
    updatedBy: email,
  });
}

// The text to show: the saved body if it has any content, otherwise the page's fallback.
export function resolveBody(savedDoc, pageId) {
  const page = PAGE_CONTENT[pageId];
  if (!page) {
    throw new Error(`Unknown page: ${pageId}`);
  }
  const body = savedDoc?.body;
  return typeof body === "string" && body.trim() !== "" ? body : page.fallback;
}
