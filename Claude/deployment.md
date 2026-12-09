# Deployment

Two Firebase projects, aliased in `.firebaserc`:

| Alias  | Project ID         | URL                              |
|--------|--------------------|----------------------------------|
| `prod` | `weddingapp-3a077` | https://weddingapp-3a077.web.app |
| `test` | `weddingapp-test`  | https://weddingapp-test.web.app  |

`firebase.json` serves the `dist/` folder (Vite's build output) as a single-page app: every route
rewrites to `index.html`. That's what lets `react-router-dom` deep links and page refreshes work.

## Build before deploy

Deploying is manual. GitHub Actions (`.github/workflows/ci.yml`) runs `npm ci`, lint, tests and
a build on every push and pull request, but it never deploys. Check for a green ✓ on the commit
before deploying. Its build has no `.env` files, so it only proves the code compiles; it isn't
the build you deploy. Automating deploys would need a Firebase credential in GitHub Secrets, which
hasn't been decided. `firebase deploy` uploads whatever is
currently in `dist/`, so always build first:

```
firebase use <prod|test>        # choose the target project
npm run lint                    # builds don't lint or test, so check first
npm test                        # unit tests (Vitest); stop if anything fails
npm run build                   # production build; reads .env + .env.production
# or, for the test project:
npm run build:test              # vite build --mode test; reads .env + .env.test
firebase deploy --only hosting
```

Vite bakes `VITE_*` values into the bundle at build time. The mode picks the env file
(`.env.<mode>`), and plain `.env` is always loaded. If you build with the wrong mode, the site
points at the wrong Firebase project, even though the deploy itself succeeds. A quick check: the
built `dist/assets/index-*.js` contains the `projectId`, which should match the alias you chose.

`npm run preview` serves the current `dist/` locally, which is useful for checking a build before
deploying. It's also the only local way to exercise the returning-guest restore, since
`npm run dev` clears `partyIdentifier` from `localStorage`.

## Admin setup (once per Firebase project)

The admin page needs console setup in each project **before** deploying code that uses it:

1. Authentication → Sign-in method: enable **Google**.
2. Authentication → Settings → Authorized domains: include `localhost` (for `npm run dev`) and
   the project's `.web.app` domain.
3. Firestore → Rules: publish the `isAdmin()`, `adminCheck`, `pageContent` and `adminExports`
   rules, and the admin-only `list` on `responses`, from `firestore-schema.md`, with the real
   admin emails.

Then, **right after the first deploy** to a project:

4. Sign in on `/admin` and enter Our Story, Schedule, Q+A and Accommodation. The code has no fallback text, so
   until then those pages show "This page isn't available right now".

Done for the test project, including the responses download rules (2026-12-09). Prod still needs
all four steps when the admin work is deployed there. Without step 3:
- every admin is treated as a non-admin and signed out
- saves fail with "This account isn't an admin"
- the Guest responses tab shows "This account isn't an admin."

## Migration history

The app moved from Create React App to Vite on 2026-11-22. It was merged to `main` and deployed
to prod the same day. The old CRA `build/` folder and the `envBackup/` copies of the
pre-migration `.env` files have been deleted.

## Local caches

`.firebase/` holds the Firebase CLI's hosting cache. It's gitignored.

## Future: Android

An Android wrapper app would need its SHA-1 fingerprint registered in Firebase for Auth to work.
This isn't relevant unless that work starts.
