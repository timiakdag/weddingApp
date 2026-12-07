// A plain-text page whose text is editable on /admin (Our Story, Schedule). The text comes from
// Firestore pageContent/{pageId}. With nothing saved, or no connection, it shows PageUnavailable.
// Props: pageId (a "text" page in PAGE_CONTENT).
//
// Only for pages that are one block of Markdown. Q+A has its own page (Questions.jsx).
import ContentWrapper from "../reactComponents/layout/ContentWrapper";
import MarkdownContent from "../reactComponents/shared/MarkdownContent";
import PageUnavailable from "../reactComponents/shared/PageUnavailable";
import Spinner from "../reactComponents/shared/Spinner";
import { PAGE_CONTENT } from "../lib/content/pageContent";
import { usePageContent } from "../lib/content/usePageContent";

function EditableTextPage({ pageId }) {
  const { content, status } = usePageContent(pageId);

  return (
    <ContentWrapper title={PAGE_CONTENT[pageId].title}>
      {status === "loading" && <Spinner />}
      {status === "ready" && <MarkdownContent markdown={content} />}
      {(status === "empty" || status === "error") && <PageUnavailable />}
    </ContentWrapper>
  );
}

export default EditableTextPage;
