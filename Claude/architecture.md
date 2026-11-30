# Architecture

## Folder layout

- `src/pages/`: routed, top-level screens, one per `<Route>` in `App.jsx`.
- `src/reactComponents/`, split into three folders on 2026-11-30:
  - `layout/`: the site shell, reused across pages: `Navbar` (App), `ContentWrapper` (About,
    Accommodation, Questions, Schedule), `PageHeader`, `InsideArchDiv`, `ArchedTextBox`.
  - `shared/`: reusable UI with generic props: `ChoiceListBinary`, `FAQItem`.
  - `rsvp/`: the RSVP steps, which are parts of one flow and not general-purpose: `RsvpPage`,
    `DietPage`, `SongPage` (with `SongEntryBox` inside it).
  - A feature has a matching pair of folders: `lib/rsvp/` for its logic and
    `reactComponents/rsvp/` for its UI.
- `src/lib/<feature>/`: non-UI logic, grouped by feature. `src/lib/rsvp/` holds the RSVP logic
  as plain modules (reducer, form validation, save rules, guest search), each with a
  `.test.js` beside it. Moved there from `src/pages/` on 2026-11-30. A future `src/lib/admin/`
  follows the same pattern.
- `scripts/`: Node helper scripts (currently the Vitest wrapper).
- `src/images/`: background images bundled by Vite (output with hashed names in `dist/assets/`).
  Carousel photos are served from Cloudinary instead (see Home below).
- `src/firebase.js`: Firebase app initialization. Exports `db` (Firestore) only.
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
  the module they test: `rsvpReducer.test.js`, `rsvpSaveRules.test.js`,
  `rsvpFormValidation.test.js`. All are pure-function unit tests with fixture data; there are no
  component tests yet, which would need jsdom and React Testing Library. Vitest reads
  `vite.config.mjs`; there's no separate Vitest config.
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

| Path             | Component       |
|------------------|-----------------|
| `/`              | `Home`          |
| `/schedule`      | `Schedule`      |
| `/ourstory`      | `About`         |
| `/q+a`           | `Questions`     |
| `/accommodation` | `Accommodation` |
| `/rsvp`          | `Rsvp`          |

`App.jsx` uses `reactComponents/layout/Navbar.jsx` as the site navigation. It also swaps the background
with Tailwind responsive classes: a desktop image at `lg:` and above, and below `lg:` a mobile
image rendered twice (stacked, the second rotated 180°).

## Shared layout

- `ContentWrapper` composes `PageHeader` + `InsideArchDiv` + `ArchedTextBox`. The informational
  pages (`About`, `Schedule`, `Accommodation`, `Questions`) are built on it.
- `Questions` renders a list of `FAQItem` accordions.
- The arch shapes come from plain CSS (`App.css`, `pages/Arch.css`, `pages/ArchedText.css`).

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

The Back, Next and Submit buttons are one row owned by `Rsvp.jsx`, inside the `<form>` and below
whichever step is rendered. The step components have no buttons of their own and never call
Firestore. Buttons are hidden (not disabled) when they don't apply.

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

- `firebase.js` initializes `firebase/app` and exports `db` from `firebase/firestore`. Nothing
  else.
- **Authentication is not active.** Guests are identified only by matching their typed name
  against `invitations`.
- `firebase` (v13) is a direct dependency. `firebaseui` was removed on 2026-11-22: it was unused
  and only supports Firebase 9/10. Adding sign-in would mean initializing and exporting Firebase
  Auth from `firebase.js`, and choosing a UI library that supports the current Firebase version.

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
