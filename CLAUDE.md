# Wedding App — Project Context

A wedding website with a guest RSVP flow. Guests look themselves up by name, RSVP for every member
of their party, record dietary requirements, and submit song requests. The rest of the site is
informational pages (schedule, our story, FAQ, accommodation).

## Tech stack

- **React 19** built with **Vite** (`vite.config.mjs`, `@vitejs/plugin-react`). Migrated from
  Create React App. Vite's entry point is `index.html` at the repo root, which loads
  `src/index.jsx`. Files containing JSX use the `.jsx` extension.
- **react-router-dom v7** for client-side routing (`src/App.jsx`).
- **Tailwind CSS 3** utility classes in JSX, run through PostCSS (`postcss.config.js`). Plain CSS files (`App.css`, `pages/Arch.css`,
  `pages/ArchedText.css`, `pages/Home.css`) cover the decorative arch shapes that are awkward to
  express as utilities.
- **Firebase**: Firestore is the datastore (`src/firebase.js` exports `db`). Firebase Hosting
  serves the site, with separate prod and test projects.
- **Cloudinary** (`@cloudinary/react`, `@cloudinary/url-gen`) serves the home-page image carousel
  in `src/pages/Home.jsx`, configured via `VITE_CLOUDINARY_CLOUD_NAME`.
- **Fuse.js** for fuzzy guest-name search.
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

- `src/pages/`: routed screens.
- `src/reactComponents/`: components in three groups. `layout/` is the site shell (`Navbar`,
  `ContentWrapper`, `PageHeader`, `InsideArchDiv`, `ArchedTextBox`). `shared/` holds reusable UI
  (`ChoiceListBinary`, `FAQItem`). `rsvp/` holds the RSVP steps (`RsvpPage`, `DietPage`,
  `SongPage`).
- `src/lib/<feature>/`: non-UI logic grouped by feature, with its tests beside it (currently
  `src/lib/rsvp/`: reducer, form validation, save rules, guest search).
- Routes (`src/App.jsx`): `/` Home, `/schedule`, `/ourstory` (About), `/q+a` (Questions),
  `/accommodation`, `/rsvp`.
- Informational pages share a layout through `ContentWrapper` (`PageHeader` + `InsideArchDiv` +
  `ArchedTextBox`).
- `App.jsx` swaps the desktop and mobile background images with Tailwind responsive classes.

### RSVP flow

`src/pages/Rsvp.jsx` owns all form state and chooses the step to render. The response being built
(`selectedGuest`, `partyMembers`, `additionalGuests`, `rsvpStatus`, `dietaryRequirements`,
`songRequests`) lives in one `useReducer` defined in `src/lib/rsvp/rsvpReducer.js`. `currentPage`,
`submitStatus`, `errorsShownFor` and the search text stay as `useState`.

1. **Step 0, `RsvpPage`**: loads the full `invitations` collection once, searches it client-side,
   then shows the matched party in a `ChoiceListBinary` (required Yes/No for each member).
2. **Steps 1..N, `DietPage`**: one step per attending guest (`rsvpStatus` "yes", including named
   extra guests), with a free-text dietary field.
3. **Final step, `SongPage`**: "play" and "don't play" lists of `{ artist, title }`.

If everyone answers and nobody is attending, the form ends at step 0, which shows Submit instead of
Next. The Back, Next and Submit buttons are one row in `Rsvp.jsx`, under whichever step is shown.

Three modules hold the RSVP rules, each with one job:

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

### Not yet wired up

`pages/Gifts.js` is on disk but not routed or imported (empty, a planned registry page). The site
navigation, including the mobile hamburger menu, is `reactComponents/layout/Navbar.jsx`.
Authentication is not active: `firebase.js` exports only `db`, so adding sign-in would start with
initializing Firebase Auth there.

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
- **Data shapes are documented in comments.** Firestore-backed components open with a comment
  describing their state and document shape, because the project has no TypeScript or prop-types.

## Config and deployment

- Environment variables use Vite's `.env` files (`.env`, `.env.development`, `.env.production`,
  `.env.test`, all gitignored). Only variables prefixed `VITE_` reach the app, through
  `import.meta.env`. Required: `VITE_FIREBASE_*` (see `src/firebase.js`) and
  `VITE_CLOUDINARY_CLOUD_NAME`. Every `VITE_` value is visible in the public bundle, so never use
  that prefix for a server-side secret.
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
  allows any client to create, update and read any document. The only protection is that the
  document ID is an unguessable UUID. This is an accepted tradeoff for a low-stakes RSVP site.
  Discuss it before tightening, because stricter ownership checks would need Firebase Auth or
  App Check.
- **The dev-mode `localStorage` clear** in the RSVP flow is intentional. Keep the
  `import.meta.env.DEV` guard if you add more persisted state. Because of it, the returning-guest
  restore only runs in a build (`npm run build:test`, then `npm run preview`).

More detail, where present, is in `Claude/` (`architecture.md`, `firestore-schema.md`,
`conventions.md`, `deployment.md`).
