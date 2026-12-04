// Renders MarkdownContent to an HTML string (renderToStaticMarkup), so no browser or jsdom is
// needed. MemoryRouter supplies the router that <Link> requires.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import MarkdownContent from "./MarkdownContent";

function render(markdown) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <MarkdownContent markdown={markdown} />
    </MemoryRouter>
  );
}

describe("MarkdownContent", () => {
  it("makes a single Enter a line break and a blank line a new paragraph", () => {
    const html = render("Dinner at 6pm\nDancing at 8pm\n\nSee you there");
    expect(html).toContain("Dinner at 6pm<br/>");
    expect(html.match(/<p /g)).toHaveLength(2);
  });

  it("renders bold and italic", () => {
    const html = render("**bold** and *italic*");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
  });

  it("opens a page on this site in the same tab", () => {
    const html = render("[see the schedule](/schedule)");
    expect(html).toContain('href="/schedule"');
    expect(html).not.toContain("target=");
  });

  it("opens other websites in a new tab", () => {
    for (const href of ["https://example.com", "//example.com"]) {
      const html = render(`[registry](${href})`);
      expect(html, href).toContain('target="_blank"');
      expect(html, href).toContain('rel="noopener noreferrer"');
    }
  });

  it("shows raw HTML as text instead of running it", () => {
    const html = render('<script>alert("x")</script>');
    expect(html).not.toContain("<script>");
  });

  it("shows a javascript: link's words without a link", () => {
    const html = render("[click me](javascript:alert(1))");
    expect(html).toContain("click me");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<a ");
  });
});
