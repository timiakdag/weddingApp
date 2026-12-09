# Conventions

Match these in new code. If a pattern seems worth changing, propose the change for the whole
project rather than breaking from it in one file.

## Where files go

- `src/pages/`: routed screens only (one per `<Route>`).
- `src/reactComponents/layout/`: the site shell used across pages (navbar, page wrapper, arch frame).
- `src/reactComponents/shared/`: reusable UI with generic props (`ChoiceListBinary`, `FAQItem`,
  `FaqList`, `MarkdownContent`, `Modal`, `PageUnavailable`, `Spinner`).
- `src/reactComponents/<feature>/`: components that belong to one flow (`rsvp/`: the RSVP steps;
  `admin/`: the admin editor's pieces).
- `src/lib/<feature>/`: plain JS logic with no JSX, grouped by feature, with each module's
  `.test.js` beside it (`rsvp/`, `content/`, `admin/`). A new feature gets its own folder instead
  of joining a shared grab-bag folder. A hook that only wraps a feature's data layer
  (`usePageContent.js`) can live there too.
- Name the `lib` folder for the data a file works with. Logic only `/admin` uses goes in an
  `admin/` subfolder of that data's folder (`lib/content/admin/drafts.js`,
  `lib/rsvp/admin/responsesExport.js`), not in `lib/admin/`. `lib/admin/` holds only what every
  admin screen shares (sign-in).
- A route with several screens gets a folder in `pages/` (`pages/admin/`). Its parent screen owns
  state that must survive switching between them (the admin drafts).
- When moving files, use `git mv` so history follows them, and run `npm test`, `npm run lint` and
  `npm run build` afterwards. A broken import fails the build, not lint.

## Grouped `props` object (RSVP flow only)

Each RSVP step component (`RsvpPage`, `DietPage`, `SongPage`, `SongEntryBox`) takes a single
object named `props` and reads values off it:

```js
function RsvpPage({ props }) {
  const name = props.name;
  const setName = props.setName;
  ...
}
```

Callers pass `<RsvpPage props={{ name, setName, ... }} />`.

Every other component destructures named props in the usual React style
(`function PageHeader({ title, className })`): `PageHeader`, `FAQItem`, `InsideArchDiv`,
`ArchedTextBox`, `ContentWrapper`, `SiteFrame`, `ChoiceListBinary`, `MarkdownContent`, `Modal`,
`EditableTextPage`, `FaqList`, `ConnectionNotice` and the `admin/` pieces. Use the grouped object only for new steps in the RSVP flow, and
plain destructured props everywhere else (for example `Gifts.js`). Moving the whole project to
destructured props would be a deliberate refactor, not something to do piecemeal.

## State lifted to the parent

`Rsvp.jsx` owns the form state. The step components are presentational. They change the response
by calling the `dispatch` they're given (`RsvpPage`, `SongPage`) or a callback (`DietPage`'s
`onDietaryChange`). There's no Context, Redux or Zustand, because the component tree is shallow
enough not to need them. Reconsider only if a feature needs to share state across distant parts of
the tree.

## `useReducer` vs `useState`

- **`useReducer`** applies when a rule covers more than one value, so that one event has to update
  several of them consistently. The RSVP response (`rsvpReducer.js`) is the example. Naming an
  extra guest also sets their `rsvpStatus`, and a host's "no" removes the host's extra guests and
  those guests' answers. Name actions after what happened (`guestStatusSet`, `partyCleared`), and
  keep the reducer pure: no Firestore calls and no `localStorage` (do those in the component, then
  dispatch the result).
- **`useState`** applies to independent values: `currentPage`, search `results`, text inputs.
- **Merge, don't pair.** When two values are really one value with several states, use one
  `useState` holding a status string. `submitStatus` used to be a separate `isSubmitting` boolean.
- **Derive, don't store.** If a value can be computed from state or props (`attendees`,
  `sessionState`), compute it during render.

Changing the response shape or its rules means updating `rsvpReducer.js` and its header comment.

## Where RSVP rules go

The RSVP rules are split by purpose into three plain modules, each with its own test file:

| Rule is about... | Module | Example |
|---|---|---|
| Which guests exist, what was typed | `rsvpReducer.js` | A host's "no" removes their extra guests |
| Whether the guest can leave a step | `rsvpFormValidation.js` | Every party member answers Yes or No |
| What gets written to Firestore | `rsvpSaveRules.js` | No diet saved for a declined guest |
| What a song entry needs (optional input) | `songRules.js` | Both artist and title to add; one per list |

- **Optional inputs don't block a step.** A half-typed song is shown in red only after its own Add
  button is pressed, and leaving the step with unadded text asks for confirmation instead of
  blocking. Required answers (Yes/No) use `STEP_REQUIREMENTS` and block Next and Submit.

- **Keep answers in state, filter on save.** Don't delete what the guest typed when they answer
  "no", so changing back to "yes" restores it. `applyAttendanceRules` decides what's saved, so
  data from any path (clicks, a restored old response, future imports) passes the same check.
- **New RSVP answer:** if it's per guest (keyed by `guestId`), add its field to
  `GUEST_ANSWER_FIELDS`. If it's for the whole party, add it to `PARTY_ANSWER_FIELDS` with its
  empty value.
- **New required field:** write a requirement `(rsvp) => { message, guestIds } | null`, add it to
  the step's list in `STEP_REQUIREMENTS`, and let the step component display it. The component
  decides how errors look; the module never knows about the UI.
- **Errors show after an attempt, not before.** A step shows its errors only after a blocked Next
  or Submit (`errorsShownFor` in `Rsvp.jsx`), then updates live.
- **Required marks:** reuse `ChoiceListBinary` (`required`, `invalidIds`, `errorMessage`) for
  Yes/No lists. Mark required inputs with an `aria-hidden` `*` and set `aria-required`, so the
  meaning doesn't depend on the symbol or on colour alone. Error text is white (`text-white`) and
  invalid button text red (`text-red-600`), because the page background is already red.

## Tests

- Vitest, with test files next to the module (`rsvpSaveRules.test.js`). Vitest finds every
  `*.test.js`/`*.test.jsx`, so `npm test` runs them all. `npm test -- rsvpSaveRules` filters by
  path, and `-t "name"` filters by test name.
- Use `describe` blocks per action or rule.
- Use fixture data only: made-up guests (`g1`, "Alex Test"), never real names or the database.
  The repo is public, and tests must give the same result every run.
- Put logic in plain modules so it can be tested without rendering. Components should stay thin.
- Use `npm test`, not `npx vitest` (see the Windows wrapper in `architecture.md`).

## Search: exact first, then fuzzy

The guest search lives in `src/lib/rsvp/guestSearch.js` (tested in `guestSearch.test.js`). It
runs in two tiers:

1. `tier1Search(guests, input)` normalizes the query (lowercases it and strips everything except
   letters and spaces), splits it into tokens, and keeps guests where every token is the **start**
   of one of their `lookupNames` ("al" finds "Alex", not "Sally"). Last and middle names work
   because the import script stores each name part as its own entry. Keep that true if the
   script changes.
2. If tier 1 finds nothing, `tier2Search(fuse, input)` falls back to Fuse.js over `searchText`,
   `lookupNames` and `fullName` (`FUSE_OPTIONS`: threshold 0.35, `ignoreLocation: true`).

`createGuestSearch(guests)` builds the Fuse index once and returns `search(input)`, which trims
the query and returns `{ status, guests }`:
- `"tooShort"`: under `MIN_QUERY_LENGTH` (2).
- `"noMatch"`: nobody matched.
- `"tooMany"`: more than `MAX_RESULTS` (5) matches. No names are returned, and `RsvpPage` shows
  "Keep typing your full name…". This stops someone from listing guests with short queries, and
  the Cloud Function must keep the same rule.
- `"found"`: 1–5 guests. `RsvpPage`
memoizes it with `useMemo(..., [allGuests])`. `getPartyMembers(guests, partyIdentifier)` returns
a party. `normalize` must stay in step with `normalize_text` in `csvFolder/csvUpload.py`, which
builds `lookupNames`.

What stays in the component is UI timing: input is debounced 250 ms using a `setTimeout` stored in
a `useRef`, and the timer is cleared on unmount. For any other searchable list, put the matching
rules in a plain module like this one and keep only the debounce in the component.

## Styling

Write Tailwind utility classes directly in JSX by default. Drop to plain CSS
(`App.css`, `pages/Arch.css`, `pages/ArchedText.css`, `pages/Home.css`) only for decorative shapes
that utilities can't express well.

When a class list gets long, put it in a named constant with a comment explaining each part
(`TEXT_COLUMN` in `ContentWrapper`, `SCROLL_AREA` in `ArchedTextBox`). Tailwind still finds the
classes, as long as each one is written out in full in the source, never assembled from pieces.

## Content stays inside the arch

The site's rule: page content sits inside the background's arch, and text must never sit over
the flowers. Buttons slightly overlapping the bottom flowers are acceptable. The rule is written
once, in the layout components, so pages don't re-implement it:

- **Text pages:** use `ContentWrapper`. A page that needs extra rows outside the scroll area,
  like RSVP's buttons, builds `<InsideArchDiv fill>` + `ArchedTextBox` itself.
- **Don't give a page its own pixel heights or scroll box.** Those were the bug: content grew
  past the flowers on some screens.
- **Home is image mode,** and the only exception: a fixed-size `InsideArchDiv` with `arch-clip`
  that never scrolls. Don't pass it `fill`.
- **Check new layout work at three sizes:** desktop, a short wide screen (such as a Surface in
  landscape), and a small phone.

## Editable page content

- **A plain-text page:**
  - Add `src/lib/content/pages/<pageId>.js` with `{ kind: "text", title }`.
  - List it in `pages/index.js`.
  - Route it to `<EditableTextPage pageId="<pageId>" />`.

  The admin dropdown picks it up, and the `pageContent/{pageId}` rule already covers it. The
  registry test checks every entry has a title and a known kind.
- **No fallback text in code.** Firestore is the only copy, so a code copy can't drift out of
  sync. Guest pages show `PageUnavailable` when there's nothing saved or the load failed. After
  deploying to a new project, an admin enters the content.
- **A page with structure** gets its own `kind`, storage shape, save function and editor, as Q+A
  does (`kind: "faq"`, `items`, `saveFaqItems`, `FaqEditor`). Don't force it into one Markdown
  box. Its list rules go in a plain module with tests (`faqItems.js`), and the Firestore rule
  needs a branch for its fields.
- **Render a page's content through one shared component** (`MarkdownContent`, `FaqList`), used
  by both the guest page and the admin preview, so the preview can't drift from the real page.
- **Text goes through `MarkdownContent`.** Never add `rehype-raw` or render saved text as HTML;
  it's admin-written but still stored data.
- **Read the cached text with `usePageContent`.** Don't call Firestore from the page. The admin
  page refetches before editing, and a save invalidates the cache.

## Effects and cleanup

Clean up anything an effect sets up. `Home.jsx` clears its carousel interval, and `RsvpPage.jsx`
clears its debounce timer on unmount. When a `useCallback` is used as an effect dependency, list
its own dependencies in full. `loadExistingResponse` in `RsvpPage.jsx` is an example.

## Persistence

`localStorage` is used for one thing only: caching `partyIdentifier` so a returning guest skips the
search step. `RsvpPage.jsx` clears it on mount when `import.meta.env.DEV` is true so
local testing doesn't start from stale state. Keep that guard if you add more persisted state.

## Comments as data-shape documentation

`Rsvp.jsx`, `rsvpReducer.js`, `rsvpSaveRules.js`, `rsvpFormValidation.js`, `ChoiceListBinary.jsx`,
`DietPage.jsx`, `Admin.jsx`, `pageContent.js` and `Modal.jsx` open with a comment block describing
their props, the shape of their state, or the Firestore documents they use. The project has no TypeScript or prop-types, so add the same kind of
comment to new Firestore-backed state.

## Environment variables

All client config goes through `VITE_*` variables in Vite's `.env` files, read with
`import.meta.env.VITE_*`, never hard-coded values. Examples are the Firebase config in
`firebase.js` and the Cloudinary cloud name in `Home.jsx`. Anything prefixed `VITE_` is shipped
in the public bundle, so the prefix is only for values that are safe to expose. For
environment checks, use `import.meta.env.DEV` / `.PROD` / `.MODE` rather than `process.env`.

## File extensions and linting

- Components and any file containing JSX are `.jsx`. Plain JS modules are `.js`. Vite rejects
  JSX in a `.js` file with "Unexpected JSX expression".
- Leave the extension off imports (`import Rsvp from "./pages/Rsvp"`), as the existing code does.
- Run `npm run lint` and `npm test` before building to deploy. Treat `react-hooks/exhaustive-deps` warnings
  as real, and add the missing dependency rather than silencing the rule.
