// One collapsible question on the Q+A page.
// Props: question (string), answer (what to show when open: a node, such as <MarkdownContent />).
//
// The answer opens with the grid-rows technique: the row animates from 0fr to 1fr, which is
// always the answer's full height, however long it is. (A max-height cap would cut off long
// answers, because the inner div hides its overflow.)
import { useState } from "react";

export default function FAQItem({ question, answer }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-stone-300 py-6">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3"
      >
        <h3 className="font-serif text-xl text-white">
          {question}
        </h3>

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-400 text-xl">
          {isOpen ? "−" : "+"}
        </div>
      </button>

      <div
        className={`grid transition-[grid-template-rows] duration-300 ${
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          {/* A div, not a <p>: Markdown answers bring their own paragraphs. */}
          <div className="pt-4 text-white">
            {answer}
          </div>
        </div>
      </div>
    </div>
  );
}
