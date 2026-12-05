// A plain-text page whose text is editable on /admin (Our Story, Schedule). The text comes from
// Firestore pageContent/{pageId}, or the page's fallback in src/lib/content/pages/ until an admin
// has saved it.
// Props: pageId (a key of PAGE_CONTENT).
//
// Only for pages that are one block of Markdown. Pages with structure (Q+A's collapsible boxes)
// need their own component and editor.
import ContentWrapper from "../reactComponents/layout/ContentWrapper";
import MarkdownContent from "../reactComponents/shared/MarkdownContent";
import { PAGE_CONTENT } from "../lib/content/pageContent";
import { usePageContent } from "../lib/content/usePageContent";

function EditableTextPage({ pageId }) {
  const { body, status } = usePageContent(pageId);

  return (
    <ContentWrapper title={PAGE_CONTENT[pageId].title}>
      {status === "loading" ? (
        <div role="status" aria-label="Loading" className="flex justify-center py-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-white" />
        </div>
      ) : (
        <MarkdownContent markdown={body} />
      )}
    </ContentWrapper>
  );
}

export default EditableTextPage;
