// The Q+A list: one FAQItem per entry, with the answer rendered as Markdown. Used by the Q+A page
// and by the admin preview, so the preview always matches the real page.
// Props: items ([{ id, question, answer }], in page order).
import FAQItem from "./FAQItem";
import MarkdownContent from "./MarkdownContent";

function FaqList({ items }) {
  return items.map(item => (
    <FAQItem
      key={item.id}
      question={item.question}
      answer={<MarkdownContent markdown={item.answer} />}
    />
  ));
}

export default FaqList;
