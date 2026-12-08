# Firestore Schema

The repo has no schema file. The field shapes below come from the read and write calls in
`src/pages/Rsvp.jsx`, `src/reactComponents/rsvp/RsvpPage.jsx` and `src/lib/content/pageContent.js`. If a task depends on exact field
behavior, check the Firebase console. The security rules, however, are the deployed rules, not a
reconstruction.

## Security rules

The rules are edited in the Firebase console (test project first, then prod) and aren't in the
repo. The real admin emails exist only there; the copy below uses placeholders.

```
function isAdmin() {
  return request.auth != null
    && request.auth.token.email_verified == true
    && request.auth.token.email in ['<admin1@example.com>', '<admin2@example.com>'];
}

match /invitations/{docId} {
  allow read: if true;
  allow write: if false;
}

match /responses/{document} {
  allow get, create, update: if true;
  allow list, delete: if false;
}

// Read-only probe the admin page uses right after sign-in. No document needs to exist: reading a
// missing document is allowed for admins and denied for everyone else.
match /adminCheck/{docId} {
  allow read: if isAdmin();
  allow write: if false;
}

match /pageContent/{pageId} {
  allow read: if true;
  // The Q+A page stores a list of entries; every other page stores one Markdown body.
  allow write: if isAdmin() && (
    (pageId == 'questions'
      && request.resource.data.keys().hasOnly(['items', 'updatedAt', 'updatedBy'])
      && request.resource.data.items is list
      && request.resource.data.items.size() <= 100)
    ||
    (pageId != 'questions'
      && request.resource.data.keys().hasOnly(['body', 'updatedAt', 'updatedBy'])
      && request.resource.data.body is string
      && request.resource.data.body.size() < 20000)
  );
  allow delete: if false;
}
```

Rules can't loop over a list, so they don't check each Q+A entry. The required fields and lengths
are enforced by `validateFaqItems` and the editor's `maxLength`s. Admin-only writing is the real
protection.

Firestore rules are OR'ed: if any `allow` matches, the request succeeds. There's no "deny wins",
so a broad rule elsewhere can't be overridden by a narrow one.

**`invitations`** is read-only from the client, and client writes are always blocked. Guest data
is loaded from a trusted context (the import script in `csvFolder/`, which uses admin
credentials), never from the web app.

**`responses`** allows any client to read (by ID), create or update a document. Listing the
collection and deleting are blocked. There's no `request.auth` check and no ownership rule, so
anyone who knows a `partyIdentifier` can read or overwrite that party's response.

This is an accepted tradeoff for a low-stakes RSVP site. `partyIdentifier` is a random UUID, so
guessing one isn't practical. Guaranteeing that only the submitting party can change its response
would need Firebase Auth or App Check plus stricter rules. An unguessable ID alone isn't enough.
Discuss before changing.

## `invitations` collection

One document per guest. The app loads the whole collection on the RSVP page with `getDocs` and
searches it client-side.

- `allowedGuests` (int)
- `fullName` (string)
- `guestId` (UUID): identifies an individual guest
- `lookupNames` (array of strings): normalized name variants for exact/substring search
- `partyIdentifier` (UUID): shared by every member of the same party
- `partyMembers` (array): party membership info
- `pages` (map): numbers associated with each form page. Not read by the current code.
- `searchText` (string): Fuse.js key for fuzzy matching on misspellings
- `searchTokens` (array): reserved for search scoring. Not used yet.

## `responses` collection

The app writes one document per party when a guest submits the form. **The document ID is the
`partyIdentifier`**, and the write uses `setDoc` (not `addDoc`), so a resubmission replaces the
existing document.

```
{
  updatedAt: serverTimestamp(),
  partyIdentifier: string,
  selectedGuest: { guestId: string, fullName: string },
  partyMembers: [
    { guestId: string, fullName: string },            // invited guests (from invitations)
    { guestId: "<hostGuestId>-guest-<i>", fullName: string,
      isAdditionalGuest: true, hostGuestId: string }, // extra guests, one slot per allowedGuests
    ...
  ],
  rsvpStatus: { [guestId]: "yes" | "no" | null },   // extra guests are always "yes" (named = attending)
  dietaryRequirements: { [guestId]: string },
  songRequests: {
    yes: [{ artist: string, title: string }, ...],
    no:  [{ artist: string, title: string }, ...],
  },
}
```

On a return visit, `loadExistingResponse` in `RsvpPage.jsx` reads the document back and fills in
`rsvpStatus`, `dietaryRequirements` and `songRequests`. It also restores extra guests by picking
the `isAdditionalGuest` entries out of `partyMembers`. Extra guests exist only in `responses`, so
the guest search (which covers `invitations` only) never finds them. Their IDs are deterministic,
so editing a name keeps the same keys in `rsvpStatus` and `dietaryRequirements`.

## `pageContent` collection

One document per editable page, keyed by the page id from `PAGE_CONTENT`
(`src/lib/content/pages/index.js`): `ourStory`, `schedule`, `accommodation`, `questions`. Written with `setDoc`
from `src/lib/content/pageContent.js`, so a save replaces the document. The shape depends on the
page's `kind`:

```
// kind "text" (ourStory, schedule, accommodation), written by savePageContent
{
  body: string,                 // Markdown; under 20,000 characters (MAX_BODY_LENGTH = 19999)
  updatedAt: serverTimestamp(),
  updatedBy: string,            // the admin's email, shown as "last edited by"
}

// kind "faq" (questions), written by saveFaqItems
{
  items: [                      // page order; at most 100 (MAX_FAQ_ITEMS)
    { id: string,               // random UUID, made when the entry is added
      question: string,         // required; at most 300 characters
      answer: string },         // Markdown; required; at most 3,000 characters
  ],
  updatedAt: serverTimestamp(),
  updatedBy: string,
}
```

The rules accept exactly these fields, so the save functions must stay in step with them. Tests
in `pageContent.test.js` check both.

There's no fallback text in the code. A page with no document, an empty `body`, or an empty
`items` list shows "This page isn't available right now". A new Firebase project's editable
pages therefore start empty, until an admin enters them.

The whole collection is fetched once per tab (`loadAllPageContent`) and cached by TanStack Query.
An answer from Firestore's offline cache is treated as a failed load.

## `adminCheck` collection

Holds no documents. `checkIsAdmin()` in `src/lib/admin/adminAuth.js` reads `adminCheck/probe`:
- Success means the account is an admin.
- `permission-denied` means it isn't, and the admin page signs it out.
- Any other error (for example offline) is rethrown, and the page offers to try again.

## Leftover snippet

There's a commented-out Firebase quickstart snippet at the bottom of `Rsvp.jsx` that references a
`users` collection. It's boilerplate, not part of the schema.
