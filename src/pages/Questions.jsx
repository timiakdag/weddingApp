// Q+A (/q+a). The questions and answers are edited on /admin and stored in Firestore
// (pageContent/questions). With nothing saved, or no connection, it shows PageUnavailable.
import ContentWrapper from "../reactComponents/layout/ContentWrapper";
import FaqList from "../reactComponents/shared/FaqList";
import PageUnavailable from "../reactComponents/shared/PageUnavailable";
import Spinner from "../reactComponents/shared/Spinner";
import { PAGE_CONTENT } from "../lib/content/pageContent";
import { usePageContent } from "../lib/content/usePageContent";

const PAGE_ID = "questions";

function Questions() {
  const { content, status } = usePageContent(PAGE_ID);

  return (
    <ContentWrapper title={PAGE_CONTENT[PAGE_ID].title}>
      {status === "loading" && <Spinner />}
      {status === "ready" && <FaqList items={content} />}
      {(status === "empty" || status === "error") && <PageUnavailable />}
    </ContentWrapper>
  );
}

export default Questions;
