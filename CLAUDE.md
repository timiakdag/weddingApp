# Wedding App — Project Context

A wedding website with a guest RSVP flow. Guests look themselves up by name, RSVP for every member
of their party, record dietary requirements, and submit song requests. The rest of the site is
informational pages (schedule, our story, FAQ, accommodation). A hidden `/admin` page lets approved
Google accounts edit the Our Story, Schedule, Q+A and Accommodation content, and download every
guest response as an Excel file.

## Tech stack

- **React 19** built with **Vite** (`vite.config.mjs`, `@vitejs/plugin-react`). Migrated from
  Create React App. Vite's entry point is `index.html` at the repo root, which loads
  `src/index.jsx`. Files containing JSX use the `.jsx` extension.
- **react-router-dom v7** for client-side routing, as a data router: `src/router.jsx` lists the
  routes (`createBrowserRouter`), `src/index.jsx` renders `<RouterProvider>`, and `src/App.jsx`
  is the shell every route renders inside (`SiteFrame` + `<Outlet />`).
- **Tailwind CSS 3** utility classes in JSX, run through PostCSS (`postcss.config.js`). Plain CSS files (`App.css`, `pages/Arch.css`,
  `pages/ArchedText.css`, `pages/Home.css`) cover the decorative arch shapes that are awkward to
  express as utilities.
- **Firebase**: Firestore is the datastore (`src/firebase.js` exports `app` and `db`). Firebase
  Auth (Google sign-in) is used only by the admin page (`src/lib/admin/adminAuth.js`). Firebase
  Hosting serves the site, with separate prod and test projects.
- **TanStack Query** (`@tanstack/react-query`) caches the editable page text. `src/index.jsx`
  creates the `QueryClient` and prefetches the text at startup.
- **react-markdown** with **remark-breaks** renders the editable page text
  (`reactComponents/shared/MarkdownContent.jsx`). Raw HTML is not rendered.
- **Cloudinary** (`@cloudinary/react`, `@cloudinary/url-gen`) serves the home-page image carousel
  in `src/pages/Home.jsx`, configured via `VITE_CLOUDINARY_CLOUD_NAME`.
- **Fuse.js** for fuzzy guest-name search.
- **write-excel-file** (`write-excel-file/browser`) builds the admin's `.xlsx` download. It's
  loaded with a dynamic `import()` only when Download is clicked, so it's a separate chunk.
- **ESLint 10** (flat config in `eslint.config.mjs`) with `eslint-plugin-react-hooks`. Run it
  with `npm run lint`.
- **Vitest 5** for unit tests (`*.test.js` next to the file under test). Run with `npm test`, or
  `npm run test:watch` to re-run on save. Both go through `scripts/vitest.mjs` (see Known gotchas).
- **GitHub Actions CI** (`.github/workflows/ci.yml`): on every push and pull request, runs
  `npm ci`, lint, `npm test` and `npm run build` on Node 26 (Ubuntu). It needs no secrets and
  never deploys.
- Installed but not yet used: `react-hook-form`, `zod`, `@hookform/resolvers`, `axios`. The RSVP
  form is managed with React's built-in `useReducer` and `useState`.

## Architecture

- `src/pages/`: routed screens. `pages/admin/` holds the `/admin` route split into its screens:
  `Admin.jsx` (sign-in, the two tabs, drafts, leave warnings), `ContentEditor.jsx` and
  `ResponsesDownload.jsx`.
- `src/reactComponents/`: components in four groups.
  - `layout/` is the site shell: `SiteFrame`, `Navbar`, `ConnectionNotice`, `ContentWrapper`,
    `PageHeader`, `InsideArchDiv`, `ArchedTextBox`.
  - `shared/` holds reusable UI: `ChoiceListBinary`, `FAQItem`, `FaqList`, `MarkdownContent`,
    `Modal`, `PageUnavailable`, `Spinner`.
  - `rsvp/` holds the RSVP steps: `RsvpPage`, `DietPage`, `SongPage`.
  - `admin/` holds the admin editor's pieces: `SignInPanel`, `EditorFooter`, `FaqEditor`,
    `FormatHelp`.
- `src/lib/<feature>/`: non-UI logic grouped by feature, with its tests beside it:
  - `rsvp/`: reducer, form validation, save rules, song rules, guest search. `rsvp/admin/` holds
    the admin's responses download.
  - `content/`: editable page content, its registry, and the FAQ list rules (`faqItems.js`).
    `content/admin/` holds the parts only the admin editor uses (`drafts.js`).
  - `admin/`: sign-in and the admin check, shared by both admin tabs.
  - The rule: `lib/<data>/` for the data a file works with, and an `admin/` subfolder for the parts
    only `/admin` uses.
- Routes (`src/router.jsx`):
  - `/` Home
  - `/schedule`, `/ourstory` and `/accommodation`: all `EditableTextPage`, each with its own
    `pageId`
  - `/q+a` Questions (an editable list of questions and answers)
  - `/rsvp`
  - `/admin`: lazy-loaded, and not in the Navbar

### Page layout

`SiteFrame` wraps every route. It draws the background (one image on desktop; on smaller screens
two stacked copies, the lower one flipped), the Navbar, and a content row. The frame is exactly
one window tall (`h-dvh`), so the page itself never scrolls and the background never stretches.

Content must stay inside the background's arch. Pages use one of two modes:

- **Image mode (Home):** `InsideArchDiv` with a fixed size and `arch-clip` (`pages/Arch.css`),
  which clips the photo carousel to the arch shape. It never scrolls.
- **Text mode (every other guest page):**
  - `<InsideArchDiv fill>` takes the height left under the title, and stops above the bottom
    flowers (`pb-[12dvh]` below `lg`).
  - Inside it, `ArchedTextBox` is the scroll area: content is top-aligned, fades out at the top
    and bottom edges, and has a thin white scrollbar.
  - `ContentWrapper` combines the title with these two pieces for text pages.
  - RSVP uses the pieces directly, so its button row can sit below the scroll area.

### RSVP flow

`src/pages/Rsvp.jsx` owns all form state and chooses the step to render. The response being built
(`selectedGuest`, `partyMembers`, `additionalGuests`, `rsvpStatus`, `dietaryRequirements`,
`songRequests`) lives in one `useReducer` defined in `src/lib/rsvp/rsvpReducer.js`. `currentPage`,
`submitStatus`, `errorsShownFor`, the search text and `songEntries` (song text typed but not yet
added) stay as `useState`.

1. **Step 0, `RsvpPage`**: loads the full `invitations` collection once, searches it client-side,
   then shows the matched party in a `ChoiceListBinary` (required Yes/No for each member).
2. **Steps 1..N, `DietPage`**: one step per attending guest (`rsvpStatus` "yes", including named
   extra guests), with a free-text dietary field (at most 500 characters).
3. **Final step, `SongPage`**: one optional "play" song and one optional "don't play" song, each
   `{ artist, title }` (at most 100 and 150 characters). The rules are in `src/lib/rsvp/songRules.js`:
   - **Add Song** needs both fields. With one missing, that field turns red, with its message
     under it. The mark shows only after a blocked Add, and clears once the field is filled or
     both fields are emptied.
   - **One song per list:** once a list has its song, its inputs and Add are disabled until the
     song is removed. The reducer's `songAdded` also ignores a second song.
   - **Back or Submit** with song text typed but not added asks first (`window.confirm`). OK drops
     the text and continues; Cancel stays. `songEntries` lives in `Rsvp.jsx`, not `SongPage`, so
     these buttons can see it.

If everyone answers and nobody is attending, the form ends at step 0, which is then the last step.

The Back, Next and Submit buttons are one row in `Rsvp.jsx`, below the scrolling step, so they
never scroll out of view. All three show on every step, and each is disabled where it doesn't
apply:
- Back on the first step
- Next on the last step
- Submit before the last step

Missing required answers don't disable anything: Next and Submit stay clickable, and are blocked
with error messages.

Three modules hold the RSVP rules, each with one job (plus `songRules.js` for the song inputs):

- `rsvpReducer.js`: which guests exist and what was typed. The form state keeps a declined
  guest's answers, so changing No back to Yes restores them.
- `rsvpFormValidation.js`: whether the guest can leave a step. `STEP_REQUIREMENTS` maps each step
  kind (`party`, `diet`, `songs`) to requirement functions that return `{ message, guestIds }`
  errors. Errors appear only after a blocked Next or Submit. Submit checks every step.
- `rsvpSaveRules.js`: what is written to Firestore. `applyAttendanceRules` keeps per-guest answers
  (`GUEST_ANSWER_FIELDS`) only for attending guests, and party answers (`PARTY_ANSWER_FIELDS`,
  such as `songRequests`) only if anyone attends.

On submit, `setDoc` writes `applyAttendanceRules(rsvp)` as a single document to
`responses/{partyIdentifier}`, so resubmitting overwrites the previous response instead of
duplicating it. `partyIdentifier` is cached in
`localStorage` so a returning guest's party and earlier answers reload. That cache is cleared on
mount when `import.meta.env.DEV` is true (`npm run dev`).

### Firestore data

- `invitations`: one document per guest. Fields: `guestId`, `fullName`, `partyIdentifier`,
  `partyMembers`, `allowedGuests`, `lookupNames`, `searchText`, `searchTokens` (unused), and
  `pages`. It is read-only from the client and populated outside the app.
- `responses`: one document per party, keyed by `partyIdentifier`. Fields: `updatedAt`,
  `selectedGuest`, `partyMembers`, `rsvpStatus` (by `guestId`), `dietaryRequirements` (by
  `guestId`), and `songRequests: { yes: [], no: [] }`. `partyMembers` also holds any extra guests
  a party named (up to each guest's `allowedGuests`). These are flagged
  `isAdditionalGuest: true` with a `hostGuestId`, and have the deterministic ID
  `<hostGuestId>-guest-<i>`. A named extra guest is recorded as attending.
- `pageContent`: one document per editable page, keyed by page id (`ourStory`, `schedule`,
  `accommodation`, `questions`). Anyone can read it; only admins can write. Text pages hold `body` (Markdown). The
  Q+A page holds `items: [{ id, question, answer }]`, in page order, with Markdown answers. Every
  document also has `updatedAt` and `updatedBy` (the admin's email).
- `adminCheck`: holds no documents. The admin page reads `adminCheck/probe` right after sign-in,
  and the security rules allow that only for admins.
- `adminExports`: one document, `latest`, the shared "last downloaded" marker for the responses
  download: `exportedAt` (server time), `exportedBy` (email), `latestResponseAt` (the newest
  response `updatedAt` in that file) and `responseCount`. Admin-only.

### Editable page content and `/admin`

- **Registry:** `src/lib/content/pages/` has one file per editable page, holding `{ kind, title }`.
  `pages/index.js` lists them as `PAGE_CONTENT`.
  - `kind: "text"` is one Markdown body (Our Story, Schedule, Accommodation).
  - `kind: "faq"` is a list of questions and answers (Q+A).
- **No fallback text in the code.** Firestore is the only copy, so nothing drifts out of sync.
  - A page nobody has saved, or one that failed to load, shows `PageUnavailable`: "This page
    isn't available right now. Please refresh or check back later."
  - If the startup fetch fails, `ConnectionNotice` (passed to `SiteFrame` by `App.jsx`) also
    shows a notice under the menu on every page.
- **Data layer:** `pageContent.js`.
  - `loadAllPageContent` fetches every page at once. An answer from Firestore's offline cache
    counts as a failure.
  - `readSavedContent` returns what's saved, or `null`.
  - `savePageContent` and `saveFaqItems` save each kind.
  - `faqItems.js` holds the list rules: add, move, remove, validate (question and answer are both
    required), and compare.
- **Cache:** `usePageContent(pageId)` returns `{ content, status }`, where status is `loading`,
  `ready`, `empty` or `error`. It reads the cached collection (`pageContentQuery`, fetched once
  per tab).
- **Pages:**
  - `EditableTextPage` renders any text page by `pageId`.
  - `Questions` renders the Q+A list through `FaqList`, which the admin preview also uses.
- **The admin page:** `src/pages/admin/`.
  - `Admin.jsx` signs in with Google, then checks for admin access. A non-admin is signed
    straight back out.
  - It has two tabs, **Edit content** and **Guest responses** (`section` state). A hidden tab
    unmounts. The Edit content tab shows "● Unsaved" while any page has a draft.
  - `Admin.jsx` also owns the drafts, so they outlive the editor's screen. Unsaved drafts on any
    page trigger a confirm before leaving the route (`useBlocker`: Navbar links, Back), closing or
    reloading the tab (`beforeunload`), and signing out.
  - `ContentEditor.jsx` picks the editor by kind: a textarea for text pages, or `FaqEditor`
    (reorderable rows, with a panel per entry) for Q+A.
  - It has formatting help, and a full-screen preview drawn inside a second `SiteFrame`.
  - It refetches before editing, and a save invalidates the cache.
- **Security:** hiding the route is not security. The Firestore rules decide who can write.

### Responses download (`/admin` → Guest responses)

- **The file:** `wedding-responses-YYYY-MM-DD-HHmm.xlsx`, saved by the browser like any download.
  - The **Guests** tab has one row per party member: Guest, RSVP, Dietary requirements, Party (the
    guest who answered) and Response updated. Named extra guests are marked "(extra guest)".
  - The **Songs** tab has one row per song: Party, Play / Don't play, Artist and Title.
  - Parties are sorted by name. Invited guests who haven't responded aren't listed, because they
    have no `responses` document.
- **What's new since the last download:** the panel counts responses whose `updatedAt` is newer
  than `adminExports/latest.latestResponseAt`. Both times are Firestore server times, so the
  admin's clock doesn't matter. It counts parties, both new and resubmitted. The marker is
  shared, so every admin sees the same "last downloaded" line.
- **Code, in `src/lib/rsvp/admin/`:**
  - `responses.js`: Firestore. It reads every response (a cached offline answer counts as a
    failure), and reads and saves the marker. Timestamps become JS `Date`s here.
  - `responsesExport.js`: pure rules, with tests. It builds both tabs' rows, counts the changes,
    and makes the filename. `cellText` cuts guest text over Excel's 32,767-character cell limit.
  - `writeWorkbook.js`: the only file that knows the Excel library. It writes a bold, frozen
    header row and real Excel dates.
  - `useResponsesExport.js`: TanStack Query. Download re-fetches the responses first, so the file
    includes anything submitted since the tab opened. It records the marker only after the file
    is made.
- **Guest text in the file:** every value is a text cell, never a formula, so input like `=1+1`
  shows as typed. The library escapes or drops characters that would break the file. Keep it as
  `.xlsx`, because Excel does evaluate a leading `=` in a CSV.

### Not yet wired up

`pages/Gifts.js` is on disk but not routed or imported (empty, a planned registry page). The site
navigation, including the mobile hamburger menu, is `reactComponents/layout/Navbar.jsx`.

## Conventions

- **RSVP step components take one grouped `props` object.** For example,
  `function RsvpPage({ props })` is called as `<RsvpPage props={{ name, setName, ... }} />`. This
  applies to `RsvpPage`, `DietPage`, `SongPage` and `SongEntryBox`. Other components destructure
  named props normally (`function PageHeader({ title, className })`). Match whichever style the
  surrounding code uses.
- **State is lifted to the parent.** Step components are presentational. They send changes to the
  response through the `dispatch` they receive, or through a callback such as `onDietaryChange`.
  There is no Context or external state library.
- **`useReducer` when a rule spans several values, `useState` otherwise.** Response rules that span
  fields, such as "a host's no removes their extra guests and those guests' answers", live in
  `rsvpReducer.js` as named actions. Independent UI values (`currentPage`, search results, text
  inputs) use `useState`. Derive a value instead of storing it when it can be computed, as with
  `attendees` and `sessionState`.
- **Rules live in plain modules, not components.** Shape rules go in the reducer, step
  requirements in `rsvpFormValidation.js`, and save rules in `rsvpSaveRules.js`. A new required
  field is a requirement function added to `STEP_REQUIREMENTS`. A new RSVP answer is one entry in
  `GUEST_ANSWER_FIELDS` or `PARTY_ANSWER_FIELDS`. Each comes with a unit test.
- **`ChoiceListBinary` is the reusable Yes/No list.** It's presentational: the parent passes
  `values`, `onChange`, `required`, `invalidIds` and `errorMessage`, and can add content under a
  row through the `renderAfterRow` render prop. It destructures named props.
- **Search is tiered**, in `src/lib/rsvp/guestSearch.js`. Tier 1 matches each normalized word
  against the start of the `lookupNames` entries. Only if it finds nothing does a Fuse.js fuzzy
  search run (threshold 0.35). `createGuestSearch(guests)` builds the index once and returns
  `search(input)` → `{ status, guests }`. More than 5 matches gives `"tooMany"` with no names, and
  the UI asks the guest to keep typing.
  Input is debounced 250 ms through a `useRef` timer in `RsvpPage`, because the debounce is UI
  timing and stays in the component. Reuse this split for any other searchable list.
- **Styling is Tailwind first.** Use plain CSS only for shapes that utilities can't express well.
- **Arch rules live in the layout components, not in pages.**
  - A new text page uses `ContentWrapper`, or `<InsideArchDiv fill>` + `ArchedTextBox` when it
    needs extra rows (as RSVP does).
  - Don't add pixel heights or a page's own scroll box.
  - Home's image mode is the one exception.
- **A new editable plain-text page** is a `{ kind: "text", title }` file in
  `src/lib/content/pages/`, an entry in `pages/index.js`, and a route to
  `<EditableTextPage pageId="..." />`. The Firestore rules already cover any text page id. Don't
  add fallback text: an admin enters the content.
- **Data shapes are documented in comments.** Firestore-backed components open with a comment
  describing their state and document shape, because the project has no TypeScript or prop-types.

## Config and deployment

- Environment variables use Vite's `.env` files (`.env`, `.env.development`, `.env.production`,
  `.env.test`, all gitignored). Only variables prefixed `VITE_` reach the app, through
  `import.meta.env`. Required: `VITE_FIREBASE_*` (see `src/firebase.js`) and
  `VITE_CLOUDINARY_CLOUD_NAME`. Optional: `VITE_WEDDING_DATE` and `VITE_WEDDING_VENUE`. Home shows
  them only when they're set; they're left out of `.env.test`, so the test site doesn't show them.
  Every `VITE_` value is visible in the public bundle, so never use that prefix for a server-side
  secret.
- Scripts: `npm run dev` (dev server on port 5173; `npm start` is an alias), `npm run build`
  (production, uses `.env.production`), `npm run build:test` (`vite build --mode test`, uses
  `.env.test`), `npm run preview` (serves the last build locally), `npm run lint`, `npm test`
  (runs once), `npm run test:watch`.
- Firebase aliases in `.firebaserc` are `prod` and `test`. `firebase.json` serves `dist/` as a
  SPA, rewriting all routes to `index.html`.
- Deploy steps: `firebase use <prod|test>`, then `npm run build` (or `npm run build:test`), then
  `firebase deploy --only hosting`.

## Known gotchas

- **Build before every deploy.** Deploying is manual: `firebase deploy` publishes whatever is in
  `dist/`, so skipping `npm run build` ships a stale site. Builds don't lint or test, so run
  `npm run lint` and `npm test` as well. CI checks each push but never deploys.
- **Run Vitest through `npm test`, not `npx vitest`.** Vitest 5.1 on Windows crashes every test
  file ("Cannot read properties of undefined (reading 'config')") when the working directory has a
  lowercase drive letter (`c:\`), as VS Code terminals do. Node loads Vitest's internals twice,
  under two spellings of the same path. `scripts/vitest.mjs` uppercases the drive letter before
  starting Vitest. Delete it once `npx vitest run` works from a `c:\` terminal.
- **Firestore rules are permissive by design.** `invitations` is client read-only. `responses`
  allows any client to create, update and read any document by its ID, but not to delete. Only
  admins may list the collection (for the download). A create or update is rejected if either
  song list has more than one song. The only protection is that the document ID is an unguessable UUID. This
  is an accepted tradeoff for a low-stakes RSVP site. Discuss it before tightening, because
  stricter ownership checks would need guest sign-in or App Check.
- **Editable pages start empty in a new Firebase project.** After the first deploy to a project,
  an admin enters Our Story, Schedule, Q+A and Accommodation on `/admin`. Until then those pages show "This page
  isn't available right now".
- **Security rules live only in the Firebase console**, not in the repo. The admin email list is
  in an `isAdmin()` function there (see `Claude/firestore-schema.md`, which uses placeholder
  emails). Publish rule changes to the test project first, and to prod before deploying code that
  needs them.
- **The console warning "Cross-Origin-Opener-Policy policy would block the window.closed call"
  on admin sign-in is harmless.**
  - **Cause:** Firebase's pop-up sign-in checks whether the pop-up has closed, and Google's
    sign-in page blocks that check with its own security header.
  - **Effect:** sign-in still completes, and our code can't prevent the warning.
  - **Not worth switching to redirect sign-in:** that needs more setup and brings its own
    problems with browser storage.
- **Downloaded `.xlsx` files are gitignored** (`*.xlsx`, at any depth). They hold guest names and
  dietary details, and the repo is public. Never force-add one.
- **The dev-mode `localStorage` clear** in the RSVP flow is intentional. Keep the
  `import.meta.env.DEV` guard if you add more persisted state. Because of it, the returning-guest
  restore only runs in a build (`npm run build:test`, then `npm run preview`).

More detail, where present, is in `Claude/` (`architecture.md`, `firestore-schema.md`,
`conventions.md`, `deployment.md`).
