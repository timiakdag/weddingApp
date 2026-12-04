// The pages that can be edited on /admin, keyed by page id (also the Firestore document id in
// pageContent). Each page lives in its own file: { title, fallback }.
//
// To make another page editable: add its file here, list it below, and render it the way
// About.jsx does.
import ourStory from "./ourStory";

export const PAGE_CONTENT = {
  ourStory,
};
