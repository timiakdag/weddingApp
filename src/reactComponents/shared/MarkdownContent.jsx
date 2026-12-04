// Renders editable page text (Markdown) as page content. Used by the pages and by the admin
// preview, so the preview always matches the real page.
//
// Props: markdown (string), className (optional, on the wrapping div).
//
// Safety: react-markdown shows raw HTML as plain text and strips unsafe link addresses such as
// javascript:. Keep those defaults: don't add rehype-raw or a custom urlTransform.
import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import { Link } from "react-router-dom";

// remark-breaks: a single Enter becomes a line break, as in a normal text editor.
const REMARK_PLUGINS = [remarkBreaks];

// "/schedule" is a page on this site: a router Link, so no page reload. "//example.com" also
// starts with "/", but it's another website, so it's checked for separately.
function isSitePath(href) {
  return href.startsWith("/") && !href.startsWith("//");
}

function MarkdownLink({ href = "", children }) {
  if (!href) {
    // An address react-markdown removed as unsafe: show the words, without a link.
    return <span>{children}</span>;
  }
  if (isSitePath(href)) {
    return <Link to={href} className="underline">{children}</Link>;
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
      {children}
    </a>
  );
}

const COMPONENTS = {
  // One blank line between paragraphs (1lh = one line of text), matching the <br /><br /> the
  // pages used before.
  p: ({ children }) => <p className="mb-[1lh] last:mb-0">{children}</p>,
  a: ({ href, children }) => <MarkdownLink href={href}>{children}</MarkdownLink>,
};

function MarkdownContent({ markdown, className }) {
  return (
    <div className={className}>
      <Markdown remarkPlugins={REMARK_PLUGINS} components={COMPONENTS}>
        {markdown}
      </Markdown>
    </div>
  );
}

export default MarkdownContent;
