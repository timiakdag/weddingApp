// The pages that can be edited on /admin, keyed by page id (also the Firestore document id in
// pageContent). Each page lives in its own file: { kind, title }.
//   kind "text": one Markdown body. Rendered by EditableTextPage.
//   kind "faq":  an ordered list of { id, question, answer } (answers are Markdown). Rendered by
//                FaqList, on the Q+A page.
//
// There's no fallback text in the code: Firestore is the only copy, so nothing can drift out of
// sync. A page nobody has saved yet shows "This page isn't available right now".
//
// To make another plain-text page editable: add its file here, list it below, and route it in
// App.jsx as <EditableTextPage pageId="..." />.
import ourStory from "./ourStory";
import schedule from "./schedule";
import questions from "./questions";
import accommodation from "./accommodation";

export const PAGE_CONTENT = {
  ourStory,
  schedule,
  questions,
  accommodation,
};
