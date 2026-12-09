# Architecture

## Folder layout

- `src/pages/`: routed, top-level screens, one per `<Route>` in `router.jsx`. A route made of
  several screens gets its own folder: `pages/admin/` (`Admin.jsx`, `ContentEditor.jsx`,
  `ResponsesDownload.jsx`).
- `src/reactComponents/`, in four folders:
  - `layout/`: the site shell, reused across pages: `SiteFrame`, `Navbar`, `ConnectionNotice`,
    `ContentWrapper`, `PageHeader`, `InsideArchDiv`, `ArchedTextBox` (see Page layout below).
  - `shared/`: reusable UI with generic props: `ChoiceListBinary`, `FAQItem`, `FaqList`,
    `MarkdownContent`, `Modal`, `PageUnavailable`, `Spinner` (optional `label`, and `onLight`
    for the admin's white card).
  - `rsvp/`: the RSVP steps, which are parts of one flow and not general-purpose: `RsvpPage`,
    `DietPage`, `SongPage` (with `SongEntryBox` inside it).
  - `admin/`: presentational pieces of the admin editor: `SignInPanel`, `EditorFooter`,
    `FaqEditor`, `FormatHelp`.
  - A feature has a matching pair of folders: `lib/rsvp/` for its logic and
    `reactComponents/rsvp/` for its UI.
- `src/lib/<feature>/`: non-UI logic as plain modules, grouped by feature, each with a `.test.js`
  beside it:
  - `rsvp/`: reducer, form validation, save rules, guest search. Moved there from `src/pages/` on
    2026-11-30. `rsvp/admin/` holds the admin's responses download (see "Responses download"
    below).
  - `content/`: editable page text. `pages/` is the registry, plus `pageContent.js` and
    `usePageContent.js`. `content/admin/` holds what only the admin editor uses (`drafts.js`), so
    a file's folder says who uses it.
  - `admin/`: `adminAuth.js`, for sign-in and the admin check, which both admin tabs share.
  - **Placement rule (decided 2026-12-09):** `lib/<data>/` is named for the data a file works
    with. Parts only `/admin` uses go in an `admin/` subfolder of it (`content/admin/`,
    `rsvp/admin/`), rather than in a `lib/admin/<feature>/` folder. That keeps the export next to
    the code that defines a response's shape.
- `scripts/`: Node helper scripts (currently the Vitest wrapper).
- `src/images/`: background images bundled by Vite (output with hashed names in `dist/assets/`).
  Carousel photos are served from Cloudinary instead (see Home below).
- `src/firebase.js`: Firebase app initialization. Exports `app` and `db` (Firestore).
- `src/index.jsx`: creates the TanStack `QueryClient`, starts prefetching the page text, and
  renders `<RouterProvider router={router} />` inside `QueryClientProvider`.
- `src/router.jsx`: the route list. `src/App.jsx`: the shell every route renders inside.
- `public/`: static files copied to the site root unchanged (`favicon.ico`, `manifest.json`, logos).
  `/favicon.ico` in HTML refers to `public/favicon.ico`.

## Build tooling

- **Vite** (`vite.config.mjs`, with `@vitejs/plugin-react`). `index.html` sits at the repo root
  and is the entry point: Vite starts there and bundles everything that
  `<script type="module" src="/src/index.jsx">` imports. Output goes to `dist/`.
- Files containing JSX must be `.jsx`, because Vite won't parse JSX in `.js` files. Plain JS
  modules (`firebase.js`, `rsvpReducer.js`) stay `.js`. Imports omit the extension.
- **PostCSS** (`postcss.config.js`) runs Tailwind and Autoprefixer on CSS. CRA used to do this
  implicitly, but Vite needs the config file. Without it the site builds with no Tailwind styles
  and no error.
- **ESLint** (`eslint.config.mjs`, flat config): `@eslint/js` recommended rules plus
  `eslint-plugin-react-hooks` (which includes `exhaustive-deps` and the React Compiler rules such
  as `set-state-in-effect`). Browser globals apply to `src/`, Node globals to the CommonJS
  `*.config.js` files. Builds don't run it, so use `npm run lint`.
- Config files that use `import`/`export` are `.mjs`, because `package.json` has no
  `"type": "module"`. Tailwind and PostCSS configs stay CommonJS `.js`.
- **Vitest** (`npm test` runs once, `npm run test:watch` re-runs on save). Test files sit next to
  the module they test (`rsvpReducer.test.js`, `pageContent.test.js`, `adminAuth.test.js`, and
  others).
  - Most are pure-function unit tests with fixture data.
  - Firebase is replaced with `vi.mock` where a module calls it.
  - `MarkdownContent.test.jsx` renders with `react-dom/server`'s `renderToStaticMarkup` inside a
    `MemoryRouter`, and checks the HTML. That needs no jsdom.
  - Interactive component tests would need jsdom and React Testing Library.

  Vitest reads `vite.config.mjs`; there's no separate Vitest config.
- **GitHub Actions** (`.github/workflows/ci.yml`): one `check` job on `ubuntu-latest` with
  Node 26 and an npm cache. It runs `npm ci` (fails if `package-lock.json` is out of sync), lint,
  `npm test` and `npm run build`, with `permissions: contents: read`. It's triggered by every push
  and pull request. No secrets: the build succeeds with empty `VITE_*` values. No branch
  protection is set; merges are done locally for now.
- **`scripts/vitest.mjs`** wraps the Vitest CLI to work around a Windows bug. With a lowercase
  drive letter in the working directory (`c:\`, how VS Code opens this workspace), Node loads
  Vitest's internals under two path spellings. The test file then gets a copy whose runner was
  never set, and every file fails with `reading 'config'`. The wrapper uppercases the drive letter
  for both the working directory and the CLI path. ESLint gives `scripts/**/*.mjs` Node globals.

## Routing (`src/router.jsx`)

| Path             | Component                               |
|------------------|-----------------------------------------|
| `/`              | `Home`                                  |
| `/schedule`      | `EditableTextPage pageId="schedule"`    |
| `/ourstory`      | `EditableTextPage pageId="ourStory"`    |
| `/q+a`           | `Questions`                             |
| `/accommodation` | `EditableTextPage pageId="accommodation"` |
| `/rsvp`          | `Rsvp`                                  |
| `/admin`         | `Admin` (lazy: `React.lazy` + `Suspense`) |

- **A data router.** `router.jsx` builds the routes with `createBrowserRouter` +
  `createRoutesFromElements` (the routes are still written as JSX), and `index.jsx` renders
  `<RouterProvider>`. It replaced `<BrowserRouter>` + `<Routes>` on 2026-12-08. URLs and pages are
  unchanged. The reason is `useBlocker`, which only works under a data router: it lets the admin
  page hold a navigation and ask before unsaved drafts are lost.
- **`App` is the parent route** with no path. It renders `SiteFrame` (with `ConnectionNotice`)
  around `<Outlet />`, where the matched page appears.
- `/admin` isn't in the Navbar, and it's code-split, so guests never download the admin code or
  the Firebase Auth SDK. It's a separate chunk of about 28 kB gzipped. The Excel library is a
  further chunk (about 21 kB gzipped), loaded only when an admin clicks Download.

## Page layout

```
SiteFrame                      h-dvh: one window tall; the page never scrolls
├── background                 desktop: one image (lg+); smaller: two stacked, the lower flipped
├── Navbar
└── content row                flex-1 min-h-0: the height left under the Navbar
    └── page
        ├── Home (image mode)          InsideArchDiv with fixed h-[300px] lg:h-[500px] + arch-clip
        └── text mode                  ContentWrapper, or RSVP building the same pieces
            ├── PageHeader
            └── InsideArchDiv fill     fills the height left; pb-[12dvh] lg:pb-6
                └── ArchedTextBox      the scroll area: top-aligned, mask fade, thin scrollbar
```

- **Why one window tall:** a long page used to stretch the background (and on phones crop the
  side flowers). Now content scrolls inside the arch instead.
- **`InsideArchDiv`** keeps content within the arch's width (`w-8/12 md:w-1/2 lg:w-3/4`). With
  `fill` it also takes the remaining height (`flex-1 min-h-0`; `min-h-0` lets a flex child be
  shorter than its content, so overflow scrolls instead of pushing the page). It also leaves a
  bottom gap: on phones and tablets the flipped lower image puts a crown of flowers along the
  bottom, about 9% of the screen height.
- **`ArchedTextBox`** is the scroll area.
  - Its mask fades content over the top and bottom 1.5rem. Callers pad at least that much
    (`py-6`), so the first and last lines rest clear of the fade.
  - It has a thin, translucent white scrollbar.
- **`ContentWrapper`** is the title plus `<InsideArchDiv fill>` plus `ArchedTextBox`, with the text
  styling. On desktop it narrows the scroll area to 80% of the arch (`lg:w-4/5`), so the
  scrollbar sits in the red area, inside the side vines.
- **`Rsvp`** builds the same pieces itself, so the button row can sit below the scroll area.
- **`Questions`** renders the editable Q+A list (`FaqList`, one `FAQItem` accordion per entry)
  inside `ContentWrapper`. `FAQItem` opens with the grid-rows technique (`grid-rows-[0fr]` to
  `grid-rows-[1fr]`), so an answer of any length opens fully. A `max-height` cap would clip long
  answers.
- **CSS:** the arch shapes come from plain CSS (`App.css`, `pages/Arch.css`,
  `pages/ArchedText.css`). `.arch-clip` (image mode) clips the content itself; `.arch-bg` (text
  mode) clips only a background layer.

## Editable page content (`src/lib/content/`)

- **`pages/<pageId>.js`:** each exports `{ kind, title }`. `pages/index.js` collects them as
  `PAGE_CONTENT`. The page id is also the Firestore document id in `pageContent`.
  - `kind: "text"`: one Markdown body (`ourStory`, `schedule`, `accommodation`).
  - `kind: "faq"`: an ordered list of `{ id, question, answer }` (`questions`).
- **No fallback text (decided 2026-12-07).** A copy in code would drift out of sync with what
  admins save, so Firestore is the only copy. A new project's pages start empty until an admin
  enters them.
- **`pageContent.js`:**
  - `loadAllPageContent()`: one `getDocs`, returning `{ pageId: doc }`. It throws when
    `snapshot.metadata.fromCache` is set: offline, `getDocs` answers from the (empty) local cache
    instead of failing, which would look like "nothing saved".
  - `savePageContent(pageId, body, email)` and `saveFaqItems(pageId, items, email)`. The latter
    keeps only `id`, `question` and `answer` per entry.
  - `readSavedContent(doc, pageId)`: for text pages, the body or `null` (missing or blank). For
    FAQ pages, the items array or `null` (never saved); an emptied list stays `[]`. It throws for
    an unknown page.
  - `MAX_BODY_LENGTH`.
- **`faqItems.js`:** pure list rules for the editor.
  - `createFaqItem` (with a `crypto.randomUUID()` id), `updateItem`, `removeItem`, and
    `moveItem`, which is immutable and does nothing at the ends.
  - `validateFaqItems`, which requires both question and answer, and `faqItemsEqual`.
  - Length limits.
- **`usePageContent.js`:**
  - `pageContentQuery` holds the shared query options: `staleTime` and `gcTime` are `Infinity`,
    so the content is fetched once per tab, and `retry` is 1.
  - `usePageContent(pageId)` returns `{ content, status }`, where status is `"loading"`,
    `"ready"`, `"empty"` or `"error"`.
  - `usePageContentFailed()` is used by `ConnectionNotice`.
- **Guest pages:**
  - `EditableTextPage` and `Questions` show `Spinner` while loading, then `MarkdownContent` or
    `FaqList`. On `empty` or `error` they show `PageUnavailable`: "This page isn't available right
    now. Please refresh or check back later."
  - **`ConnectionNotice`** shows "We couldn't connect. Please refresh the page." under the menu
    on every page when the startup fetch fails. `App.jsx` (the shell route) passes it to `SiteFrame` through the
    `notice` prop, so `SiteFrame` itself never fetches, and the admin preview doesn't show it.
- **`MarkdownContent`** (`shared/`) is `react-markdown` + `remark-breaks`.
  - A single Enter makes a line break, and a blank line makes a paragraph (`mb-[1lh]`).
  - Raw HTML is shown as text.
  - Unsafe link protocols are dropped by react-markdown's default `urlTransform`.
  - Links starting with `/` (but not `//`) become router `Link`s; other links open in a new tab
    with `rel="noopener noreferrer"`.

## Admin (`src/pages/admin/`)

- **Split:** `Admin.jsx` handles sign-in and the tabs, and owns the state that must outlive the
  editor's screen (`pageId`, `drafts`, the content query). `ContentEditor.jsx` is the editor,
  receiving those as props; its modals and FAQ errors are local state. `ResponsesDownload.jsx`
  is the second tab.
- **Tabs:** `section` is `"content" | "responses"`. Only the selected tab is rendered, so the other
  unmounts. That's safe for the editor because the drafts live in `Admin`. The Edit content tab
  shows "● Unsaved" while any page has a draft.
- **The white card** has `self-start`. `SiteFrame`'s content row is a fixed-height flex row, which
  stretches its children to its height by default. Without `self-start`, taller content (the tab
  bar pushed the footer down) spilled out below the card.
- **Auth status:** `authStatus` is `checking | signedOut | verifying | checkFailed | admin`.
  - `onAuthStateChanged` runs in an effect; its return value is the cleanup.
  - When a user appears, `checkIsAdmin()` runs. A non-admin is signed out, with a notice.
- **Loading the content:** `useQuery({ ...pageContentQuery, staleTime: 0, enabled: isAdmin })`
  refetches when the editor opens. If that load fails, the editor isn't shown, so an empty editor
  can't overwrite real saved content. A never-saved page opens empty (`""` or `[]`).
- **Editor by kind:** text pages get a textarea. FAQ pages get `FaqEditor`:
  - One row per entry, showing the question, with ↑ and ↓ and Delete (`window.confirm`).
  - Clicking a row opens its question and answer fields.
  - "+ Add entry" appends one with its panel open.
  - Which row is open is local UI state in `FaqEditor`; rows with errors are always open.
- **Drafts:**
  - Drafts are kept per page (`drafts[pageId]`): a string or an items array. The editor shows
    `draft ?? savedEditorContent(...)`.
  - `lib/content/admin/drafts.js` decides what's unsaved: `isDraftUnsaved` (`!==` or
    `faqItemsEqual`; a draft edited back to the saved text doesn't count) drives the editor's
    Unsaved marker, and `unsavedPageIds` checks every page's draft.
  - While any page is unsaved, three warnings name the pages: `useBlocker` + `window.confirm`
    before leaving the route (Navbar links, the Back button), `beforeunload` before closing or
    reloading the tab (the browser shows its own wording), and a confirm on Sign out.
- **Saving:** `handleSave` validates FAQ drafts first. Missing fields block the save and set
  `faqErrorsShownFor`, so errors show only after a blocked Save, as in RSVP. The save is a
  `useMutation` that picks `savePageContent` or `saveFaqItems`. Its `onSuccess` returns
  `invalidateQueries`, so the guest pages and the editor show the new content.
- **Modals:** `Modal` (`shared/`) wraps a native `<dialog>`, with `showModal()` called from an
  effect. Esc and Close both end in the dialog's `close` event.
  - Formatting help is a normal modal.
  - The preview is `fullScreen`. It renders the draft (`MarkdownContent` or `FaqList`) inside a
    second `SiteFrame` and `ContentWrapper`, so it's laid out exactly like the real page.
  - Clicks on links and on the Navbar row (`[data-site-nav]`) are swallowed in the capture
    phase, so nothing navigates away from the draft. Other clicks work, so FAQ answers open. It
    doesn't use `inert`, because that would also block wheel scrolling and the FAQ buttons.

## Responses download (`/admin` → Guest responses)

Built 2026-12-09. It exports every `responses` document to an `.xlsx` and tracks what changed
since the last download.

```
ResponsesDownload.jsx (pages/admin)      displays status; Download and Refresh buttons
└── useResponsesExport(email)            TanStack Query: two queries + the download mutation
    ├── responses.js                     Firestore: loadAllResponses, loadLastExport, saveLastExport
    ├── responsesExport.js               pure: rows, change count, filename, cellText (tested)
    └── writeWorkbook.js                 write-excel-file, loaded by dynamic import()
```
(all under `src/lib/rsvp/admin/` except the screen)

- **The file** (`exportFileName`): `wedding-responses-YYYY-MM-DD-HHmm.xlsx`, in local time. The
  browser saves it like any download; the page can't choose a folder.
  - **Guests tab** (`buildGuestRows`): one row per `partyMembers` entry, giving Guest (extra guests
    get " (extra guest)"), RSVP (Yes / No / blank), Dietary requirements, Party
    (`selectedGuest.fullName`) and Response updated (a `Date`).
  - **Songs tab** (`buildSongRows`): one row per song, giving Party, List ("Play" / "Don't play"),
    Artist and Title. Only fully blank entries are skipped; half-filled ones are kept.
  - Parties are sorted by `selectedGuest` name. The workbook has a bold, frozen header row, column
    widths, and the date format `yyyy-mm-dd hh:mm`.
- **The marker,** `adminExports/latest`: `{ exportedAt, exportedBy, latestResponseAt,
  responseCount }`.
  - `countChangedSince(responses, latestResponseAt)` counts responses with a newer `updatedAt`.
  - It compares against the newest response *in the last file*, not the download time. Both sides
    are server times, so client clock skew can't matter, and a response saved mid-download is
    still caught.
  - It counts parties, both new and resubmitted. They can't be told apart, because `setDoc`
    overwrites the document.
  - `latestResponseAt` falls back to the epoch if no response has a time, since the rule requires a
    timestamp.
- **Queries:** `["admin", "responses"]` and `["admin", "lastExport"]`, with `staleTime: 0` and
  `retry: 1`. They load when the tab opens, not at sign-in.
  - Download calls `queryClient.query(responsesQuery)` to fetch fresh data, builds and saves the
    file, then writes the marker and invalidates `lastExport`. (`fetchQuery` is deprecated in
    TanStack Query 5.108 in favour of `query`.)
  - `status` is `"error"` if either query failed, even while the other is still loading.
- **Screen states:** a spinner while loading. On an error, "This account isn't an admin."
  (`permission-denied`) or "Couldn't load responses…", plus Try again. When ready, it shows:
  - the response count
  - "Not downloaded yet." / "Last downloaded … by … (N responses)."
  - "**N new or changed since then.**" or "Nothing new since the last download."
  - Download (disabled with no responses; "Preparing file…" while working) and Refresh

  Download stays enabled when nothing has changed.
- **Guest text** passes through `cellText`: anything that isn't a string becomes `""`, and text
  over Excel's 32,767-character limit is cut and ends with "…".
  - write-excel-file writes strings as shared-string cells (`t="s"`), never formulas, so `=1+1`
    stays text.
  - It drops XML-invalid characters and escapes `&`, `<` and `>`.
  - A CSV re-save would make Excel evaluate a leading `=`, `+`, `-` or `@`, so keep the file as
    `.xlsx`.
- **`.gitignore`** has `*.xlsx` (any depth), because the file holds guest names and dietary
  details.
- **Not included yet:** invited guests with no response, and columns for future RSVP questions.
  Both are on the roadmap.

## Home (`src/pages/Home.jsx`)

An image carousel served by Cloudinary:

- A `Cloudinary` instance is built from `import.meta.env.VITE_CLOUDINARY_CLOUD_NAME`.
- Each public ID is transformed with `fill().width(1200).height(600).gravity("faces")` and
  `format('auto')`.
- A spinner shows until every image has preloaded (a `new Image()` per URL in a `useEffect`).
- A `setInterval` advances `currentIndex` every 5 seconds. Its cleanup function clears the
  interval.
- Slides cross-fade by toggling opacity classes on stacked `<AdvancedImage>` elements.

## RSVP flow

`src/pages/Rsvp.jsx` owns all the state for the multi-step form:

- **`useReducer(rsvpReducer)`** (`src/lib/rsvp/rsvpReducer.js`): the response being built, made up
  of `selectedGuest`, `partyMembers`, `additionalGuests`, `rsvpStatus`, `dietaryRequirements` and
  `songRequests`. Actions: `partySelected`, `responseLoaded`, `partyCleared`, `guestStatusSet`,
  `additionalGuestNamed`, `dietChanged`, `songAdded`, `songRemoved`. The reducer enforces the
  rules about which guests exist (a host's "no" removes their extra guests), and
  `responseLoaded` ignores a response for a party that is no longer selected. It does **not**
  clear a declined guest's own answers, and it restores saved responses as-is. Both are left to
  the save rules.
- **`useState`**: `name` (search text), `currentPage`, `errorsShownFor` (the
  `partyIdentifier:page` key where Next or Submit was blocked),
  `submitStatus` (`"idle" | "submitting" | "success" | "error"`), and `songEntries`
  (`{ yes: { artist, title }, no: { artist, title } }`, the song text typed but not yet added).
  `songEntries` is UI text, not part of the response, so it isn't in the reducer. It's held here,
  not in `SongPage`, so Back and Submit can warn before it's lost.
- **Derived on each render**:
  - In `Rsvp.jsx`:
    - `everyone`: party members plus named extra guests, saved as `partyMembers`.
    - `attendees`: the subset with `rsvpStatus` "yes", one diet page each.
    - `stepKind`: `"party"`, `"diet"` or `"songs"`.
    - `stepErrors`: `getStepErrors(stepKind, rsvp)`.
    - `showStepErrors`: `errorsShownFor` matches the current step, so errors reset on any step or
      party change without reset code.
    - `lastPage`: the song page, or 0 when everyone answered and nobody attends.
    - `unaddedSongTyped`: on the song step with text in `songEntries` (`hasTypedSong`).
  - In `RsvpPage.jsx`, `sessionState`: `"party"` when `partyMembers` is non-empty, otherwise
    `"search"`.

`RsvpPage` and `SongPage` receive `dispatch`. `DietPage` receives an `onDietaryChange` callback.
`SongPage` also receives `songEntries` and `setSongEntries`.
`RsvpPage` also receives `stepErrors` and `showStepErrors`.

### Rules modules

- **`rsvpFormValidation.js`** (form UI): `STEP_REQUIREMENTS` maps each step kind to a list of
  requirement functions `(rsvp) => { message, guestIds } | null`. `getStepErrors(stepKind, rsvp)`
  gates Next, and `getFormErrors(rsvp)` (every step) gates Submit. An unknown step kind throws.
  Today the only requirement is `allMembersAnswered` on `party`. Extra guests are exempt, because
  naming one is their answer.
- **`rsvpSaveRules.js`** (Firestore): `applyAttendanceRules(rsvp)` returns a copy for saving.
  Per-guest fields (`GUEST_ANSWER_FIELDS`, currently `dietaryRequirements`) keep only attending
  guests. Party fields (`PARTY_ANSWER_FIELDS`, currently `songRequests`) reset to empty when
  `anyoneAttending` is false. Because every save passes through it, stale data from older
  responses can't be resaved.
- **`songRules.js`** (song inputs): `MAX_ARTIST_LENGTH` 100, `MAX_TITLE_LENGTH` 150 and
  `MAX_SONGS_PER_LIST` 1.
  - `missingSongFields(entry)` returns `[]` when both fields are empty or both are filled,
    otherwise the empty one.
  - `canAddSong(entry, list)` requires both fields and room in the list. `isSongListFull(list)`
    checks the room, and the reducer's `songAdded` uses it too.
  - `hasTypedSong(entries)` decides whether Back and Submit ask first.
  - Songs are optional, so none of this is in `STEP_REQUIREMENTS`. A half-typed song never blocks
    Submit; the guest confirms dropping it instead.

### `ChoiceListBinary` (`src/reactComponents/shared/ChoiceListBinary.jsx`)

A reusable list of labelled Yes/No rows, built for the party list and intended for future
required Yes/No lists.
- **Props:** `items` (`[{ id, label }]`), `values`, `onChange(id, value)`, `required` (a `*` on
  every row), `invalidIds` (red Yes/No text), `errorMessage` (white text under the list), and
  `renderAfterRow(id)`.
- **Render prop:** `RsvpPage` uses `renderAfterRow` for the extra-guest name inputs, so the
  component knows nothing about extra guests.
- **Accessibility:** each row is a `radiogroup` with `aria-required`/`aria-invalid`. The `*` is
  `aria-hidden`.
- **Grid:** `grid-cols-[1fr_auto]` keeps the button column aligned.

`getCurrentPage()` picks the step to render:

1. **Page 0, `RsvpPage`**: guest lookup.
   - Loads the entire `invitations` collection once on mount, then searches it client-side with
     `createGuestSearch` from `lib/rsvp/guestSearch.js` (see `conventions.md`).
   - Selecting a guest loads their whole party in a `ChoiceListBinary`, with a required Yes/No
     per member.
   - Next with anyone unanswered doesn't advance. It shows a white message and turns the
     unanswered rows' Yes/No text red.
   - "Change Guest" resets the selection and clears all form state.
2. **Pages 1..N, `DietPage`**: one page per entry in `attendees` (guests answering "yes",
   including named extra guests), with free-text dietary requirements. The guest is found by
   `dietIndex = currentPage - 1`. A guest who changes to "no" keeps their entry in state (it comes
   back if they change to "yes"), but it isn't saved. The textarea stops at 500 characters.
3. **Last page, `SongPage`**: "Song You Want To Hear" and "Song you DON'T Want To Hear", each an
   artist + title input pair (`SongEntryBox`, `maxLength` 100/150) with Add Song. Backed by
   `songRequests: { yes: [], no: [] }`, with at most one song each.
   - **Add Song** with one field empty adds nothing. It sets `addTried[list]` (local state), so
     that field gets a red border and placeholder, with "Add the artist too." or "Add the song
     title too." directly under it. Filling the field clears the mark. Emptying both fields
     resets `addTried`, so the mark returns only on the next blocked Add. Typing alone never
     shows red.
   - **A full list:** both inputs and Add are disabled, with "Remove this song to choose a
     different one." Older responses with more songs still load and save as they are.
   - **Back / Submit:** with `unaddedSongTyped`, `prevPageLogic` and `handleSubmit` confirm
     first ("Songs you typed but didn't add with "Add Song" won't be saved. Go back / Submit
     anyway?"). Submit confirms after its other checks, so a guest is never asked and then
     blocked. OK on Back clears `songEntries`.
   - **Enter** in a song input submits the form (the owner's choice, 2026-12-10), so it gets the
     same Submit confirm.

When everyone has answered and nobody attends, the form ends at page 0 (`lastPage`), and Submit
appears there.

The Back, Next and Submit buttons are one row owned by `Rsvp.jsx`, inside the `<form>`. The row
sits below the `ArchedTextBox` that scrolls the step, so it never scrolls out of view. The step
components have no buttons of their own and never call Firestore.

- **All three buttons show on every step.** Each is disabled where it doesn't apply, using the
  derived `isFirstStep` and `isLastStep`:
  - Back on the first step.
  - Next on the last step.
  - Submit before the last step, and while submitting.
- **Missing answers don't disable anything:** Next and Submit stay clickable and show the errors.
- **The row is hidden before a party is selected** (`showFormButtons`).
- **`handleSubmit` also refuses to run before the last step.**

**Submission** (`handleSubmit` in `Rsvp.jsx`, the only place `setDoc` runs):
- `getFormErrors(rsvp)` must be empty. Otherwise the errors are shown and nothing is saved.
- The payload's `rsvpStatus`, `dietaryRequirements` and `songRequests` come from
  `applyAttendanceRules(rsvp)`.
- `setDoc` writes one document to `responses/{partyIdentifier}`, so a resubmission overwrites
  instead of duplicating.
- On success, the component shows a thank-you screen. On failure, it shows an error screen.

**Session resumption:**
- After submitting, `partyIdentifier` is cached in `localStorage`.
- On a return visit, `RsvpPage` restores the party from that cache once `invitations` has loaded,
  and `loadExistingResponse` fetches the earlier answers.
- `RsvpPage` remounts every time the guest returns to step 0, so the restore skips when
  `partyMembers` is already populated. Without that check, Back would overwrite unsubmitted
  answers with the saved response.
- Under `npm run dev` (`import.meta.env.DEV`), the cache is cleared on mount so local testing
  never starts from stale state. To test the restore locally, use a build with `npm run preview`.

## Firebase

- `firebase.js` initializes `firebase/app`, and exports `app` and `db` from `firebase/firestore`.
- **Auth is for admins only.** `src/lib/admin/adminAuth.js` creates Firebase Auth with Google
  sign-in (`signInWithPopup`), and only the lazy admin chunk imports it. Signed-in admins can also
  list `responses` and read and write `adminExports`, for the responses download. Guests never sign in:
  they're identified by matching their typed name against `invitations`.
- `firebase` (v13) is a direct dependency. `firebaseui` was removed on 2026-11-22: it was unused
  and only supports Firebase 9/10. The admin sign-in uses a plain button, not a UI library.

## Not wired up

- **Empty:** `pages/Gifts.js`, a planned registry page. It isn't routed or imported.
- `FormCard.jsx` (an early step wrapper with "Step X of Y" and Back/Next), `SongInput.jsx` and
  `InnerArchDiv.jsx` were deleted on 2026-11-30. All three were unused, and git history has them.

The mobile hamburger menu is built into `reactComponents/layout/Navbar.jsx`. There's no separate
menu component.

## Config

Environment variables live in Vite env files (`.env`, `.env.development`, `.env.production`,
`.env.test`), all gitignored. Vite loads `.env` plus `.env.<mode>`: `development` for
`npm run dev`, `production` for `npm run build`, `test` for `npm run build:test`. Only `VITE_`
variables reach the code, through `import.meta.env`. A fresh clone needs them recreated:

- `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`,
  `_MESSAGING_SENDER_ID`, `_APP_ID` (per environment file)
- `VITE_CLOUDINARY_CLOUD_NAME` (in `.env`)
- `VITE_WEDDING_DATE`, `VITE_WEDDING_VENUE` (optional; in `.env.development` with made-up values
  and `.env.production` with the real ones). They're left out of `.env.test`, so the test site
  doesn't show them. Home hides the block when they're unset.
