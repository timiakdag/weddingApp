# Architecture

## Folder layout

- `src/pages/`: routed, top-level screens, one per `<Route>` in `App.jsx`.
- `src/reactComponents/`, in four folders:
  - `layout/`: the site shell, reused across pages: `SiteFrame`, `Navbar`, `ContentWrapper`,
    `PageHeader`, `InsideArchDiv`, `ArchedTextBox` (see Page layout below).
  - `shared/`: reusable UI with generic props: `ChoiceListBinary`, `FAQItem`, `MarkdownContent`,
    `Modal`.
  - `rsvp/`: the RSVP steps, which are parts of one flow and not general-purpose: `RsvpPage`,
    `DietPage`, `SongPage` (with `SongEntryBox` inside it).
  - `admin/`: presentational pieces of the admin editor: `SignInPanel`, `EditorFooter`,
    `FormatHelp`.
  - A feature has a matching pair of folders: `lib/rsvp/` for its logic and
    `reactComponents/rsvp/` for its UI.
- `src/lib/<feature>/`: non-UI logic as plain modules, grouped by feature, each with a `.test.js`
  beside it:
  - `rsvp/`: reducer, form validation, save rules, guest search. Moved there from `src/pages/` on
    2026-11-30.
  - `content/`: editable page text. `pages/` is the registry, plus `pageContent.js` and
    `usePageContent.js`.
  - `admin/`: `adminAuth.js`, for sign-in and the admin check.
- `scripts/`: Node helper scripts (currently the Vitest wrapper).
- `src/images/`: background images bundled by Vite (output with hashed names in `dist/assets/`).
  Carousel photos are served from Cloudinary instead (see Home below).
- `src/firebase.js`: Firebase app initialization. Exports `app` and `db` (Firestore).
- `src/index.jsx`: creates the TanStack `QueryClient`, starts prefetching the page text, and wraps
  the app in `QueryClientProvider` and `BrowserRouter`.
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

## Routing (`src/App.jsx`)

| Path             | Component                               |
|------------------|-----------------------------------------|
| `/`              | `Home`                                  |
| `/schedule`      | `EditableTextPage pageId="schedule"`    |
| `/ourstory`      | `EditableTextPage pageId="ourStory"`    |
| `/q+a`           | `Questions`                             |
| `/accommodation` | `Accommodation`                         |
| `/rsvp`          | `Rsvp`                                  |
| `/admin`         | `Admin` (lazy: `React.lazy` + `Suspense`) |

`App.jsx` wraps `<Routes>` in `SiteFrame`. `/admin` isn't in the Navbar, and it's code-split, so
guests never download the admin code or the Firebase Auth SDK. It's a separate chunk of about
25 kB gzipped.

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
- **`Questions`** renders a list of `FAQItem` accordions inside `ContentWrapper`.
- **CSS:** the arch shapes come from plain CSS (`App.css`, `pages/Arch.css`,
  `pages/ArchedText.css`). `.arch-clip` (image mode) clips the content itself; `.arch-bg` (text
  mode) clips only a background layer.

## Editable page text (`src/lib/content/`)

- **`pages/<pageId>.js`:** each exports `{ title, fallback }`. `pages/index.js` collects them as
  `PAGE_CONTENT`. The page id is also the Firestore document id in `pageContent`.
- **`pageContent.js`:**
  - `loadAllPageContent()`: one `getDocs`, returning `{ pageId: doc }`.
  - `savePageContent(pageId, body, email)`.
  - `resolveBody(doc, pageId)`: the saved body, or the fallback when it's missing or blank. It
    throws for an unknown page.
  - `MAX_BODY_LENGTH`.
- **`usePageContent.js`:**
  - `pageContentQuery` holds the shared query options: `staleTime` and `gcTime` are `Infinity`,
    so the text is fetched once per tab, and `retry` is 1.
  - `usePageContent(pageId)` returns `{ body, status: "loading" | "ready" }`. A failed fetch also
    resolves to the fallback.
- **`EditableTextPage`** (`src/pages/`) shows a spinner while loading, then `MarkdownContent`
  inside `ContentWrapper`.
- **`MarkdownContent`** (`shared/`) is `react-markdown` + `remark-breaks`.
  - A single Enter makes a line break, and a blank line makes a paragraph (`mb-[1lh]`).
  - Raw HTML is shown as text.
  - Unsafe link protocols are dropped by react-markdown's default `urlTransform`.
  - Links starting with `/` (but not `//`) become router `Link`s; other links open in a new tab
    with `rel="noopener noreferrer"`.

## Admin (`src/pages/Admin.jsx`)

- **Auth status:** `authStatus` is `checking | signedOut | verifying | checkFailed | admin`.
  - `onAuthStateChanged` runs in an effect; its return value is the cleanup.
  - When a user appears, `checkIsAdmin()` runs. A non-admin is signed out, with a notice.
- **Loading the text:** `useQuery({ ...pageContentQuery, staleTime: 0, enabled: isAdmin })`
  refetches when the editor opens. If that load fails, the editor isn't shown, so the fallback
  can't overwrite real saved text.
- **Drafts:**
  - Drafts are kept per page (`drafts[pageId]`). The textarea shows `draft ?? savedBody`.
  - `isDirty` is derived from them. It drives the Unsaved marker and a `beforeunload` warning.
    Navbar links aren't blocked: `BrowserRouter` can't block navigation.
- **Saving:** `useMutation`. Its `onSuccess` returns `invalidateQueries`, so the guest pages and
  the editor show the new text.
- **Modals:** `Modal` (`shared/`) wraps a native `<dialog>`, with `showModal()` called from an
  effect. Esc and Close both end in the dialog's `close` event.
  - Formatting help is a normal modal.
  - The preview is `fullScreen`. It renders the draft inside a second `SiteFrame` and
    `ContentWrapper`, so it's laid out exactly like the real page.
  - Clicks inside the preview are swallowed in the capture phase. It doesn't use `inert`,
    because that would also block wheel scrolling.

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
  `partyIdentifier:page` key where Next or Submit was blocked), and
  `submitStatus` (`"idle" | "submitting" | "success" | "error"`).
- **Derived on each render**:
  - In `Rsvp.jsx`:
    - `everyone`: party members plus named extra guests, saved as `partyMembers`.
    - `attendees`: the subset with `rsvpStatus` "yes", one diet page each.
    - `stepKind`: `"party"`, `"diet"` or `"songs"`.
    - `stepErrors`: `getStepErrors(stepKind, rsvp)`.
    - `showStepErrors`: `errorsShownFor` matches the current step, so errors reset on any step or
      party change without reset code.
    - `lastPage`: the song page, or 0 when everyone answered and nobody attends.
  - In `RsvpPage.jsx`, `sessionState`: `"party"` when `partyMembers` is non-empty, otherwise
    `"search"`.

`RsvpPage` and `SongPage` receive `dispatch`. `DietPage` receives an `onDietaryChange` callback.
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
   back if they change to "yes"), but it isn't saved.
3. **Last page, `SongPage`**: "play" and "don't play" lists, each with an artist + title input
   (`SongEntryBox`). Backed by `songRequests: { yes: [], no: [] }`.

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
  sign-in (`signInWithPopup`), and only the lazy admin chunk imports it. Guests never sign in:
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
