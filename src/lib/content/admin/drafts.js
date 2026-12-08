// Unsaved admin drafts: which pages have edits that differ from what's saved in Firestore. Used
// only by the /admin editor.
//
// drafts     { pageId: draft } for pages the admin has typed in: a string for text pages, an items
//            array for FAQ pages.
// savedDocs  the pageContent query's data, { pageId: savedDoc }, or undefined while loading.
//
// A draft that was edited back to match the saved content doesn't count as unsaved.
import { PAGE_CONTENT, readSavedContent } from "../pageContent";
import { faqItemsEqual } from "../faqItems";

// What the editor shows for a page with no draft: the saved content, or an empty editor if the
// page has never been saved.
export function savedEditorContent(savedDoc, pageId) {
  const isFaq = PAGE_CONTENT[pageId].kind === "faq";
  return readSavedContent(savedDoc, pageId) ?? (isFaq ? [] : "");
}

export function isDraftUnsaved(pageId, draft, savedDoc) {
  if (draft === undefined) {
    return false;
  }
  const saved = savedEditorContent(savedDoc, pageId);
  return PAGE_CONTENT[pageId].kind === "faq" ? !faqItemsEqual(draft, saved) : draft !== saved;
}

// Every page with an unsaved draft, not just the one showing in the editor.
export function unsavedPageIds(drafts, savedDocs) {
  return Object.keys(drafts).filter(pageId => isDraftUnsaved(pageId, drafts[pageId], savedDocs?.[pageId]));
}
