// The pages that can be edited on /admin, keyed by page id (also the Firestore document id in
// pageContent). Each page lives in its own file: { title, fallback }.
//
// To make another plain-text page editable: add its file here, list it below, and route it in
// App.jsx as <EditableTextPage pageId="..." />.
import ourStory from "./ourStory";
import schedule from "./schedule";

export const PAGE_CONTENT = {
  ourStory,
  schedule,
};
