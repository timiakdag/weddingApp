// Our Story. The text is editable on /admin: it comes from Firestore pageContent/ourStory, or the
// fallback in src/lib/content/pages/ourStory.js until an admin has saved it.
import ContentWrapper from "../reactComponents/layout/ContentWrapper";
import MarkdownContent from "../reactComponents/shared/MarkdownContent";
import { PAGE_CONTENT } from "../lib/content/pageContent";
import { usePageContent } from "../lib/content/usePageContent";

const PAGE_ID = "ourStory";

function About() {
  const { body, status } = usePageContent(PAGE_ID);

  return (
    <ContentWrapper title={PAGE_CONTENT[PAGE_ID].title}>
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

export default About;
