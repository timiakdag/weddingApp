// The formatting help shown from the ⓘ button on /admin. Each example is rendered through
// MarkdownContent, so "Looks like" is exactly what the site will show. Enter and blank lines
// aren't listed: they work as in any text editor.
import MarkdownContent from "../shared/MarkdownContent";

const FORMATS = [
  {
    name: "Bold",
    type: "We met at **Barcelona wine bar**",
    description: "Put two stars on each side of the words.",
  },
  {
    name: "Italic",
    type: "We were *so* happy",
    description: "Put one star on each side of the words.",
  },
  {
    name: "Link to a page on this site",
    type: "Here is [the schedule](/schedule)",
    description:
      "The words to click go in square brackets, then the page address in round brackets. " +
      "Opens in the same tab. Pages: /schedule, /ourstory, /q+a, /accommodation, /rsvp.",
  },
  {
    name: "Link to another website",
    type: "See [our registry](https://www.withjoy.com)",
    description: "Same as above, with the full address starting https://. Opens in a new tab.",
  },
];

function FormatHelp() {
  return (
    <ul className="flex flex-col gap-5">
      {FORMATS.map(format => (
        <li key={format.name}>
          <h3 className="font-bold">{format.name}</h3>
          <p className="text-sm text-gray-700">{format.description}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div>
              <div className="text-xs uppercase text-gray-500">You type</div>
              <code className="block rounded bg-gray-100 p-2 text-sm">{format.type}</code>
            </div>
            <div>
              <div className="text-xs uppercase text-gray-500">Looks like</div>
              {/* pointer-events-none: clicking an example link must not leave the editor. */}
              <MarkdownContent
                markdown={format.type}
                className="pointer-events-none rounded border border-gray-300 p-2 text-sm"
              />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default FormatHelp;
