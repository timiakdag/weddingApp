// Sign-in helpers for the hidden /admin page. Only Admin.jsx imports this file, so the Firebase
// Auth SDK is loaded in the admin chunk and never in the bundle guests download.
//
// Who counts as an admin is decided by the Firestore rules, not by this code. The rules define
// isAdmin() with the admin email list (kept in the Firebase console, never in the repo), and
// only admins may read the adminCheck collection. checkIsAdmin() asks Firestore by trying that
// read. No document needs to exist: reading a missing document is still allowed or denied by
// the rules.
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { app, db } from "../../firebase";

export const auth = getAuth(app);

export function signIn() {
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export function signOut() {
  return firebaseSignOut(auth);
}

// true for an admin, false when the rules deny the read. Any other error (offline, Firestore
// unavailable) is rethrown, so the page can say "try again" instead of signing an admin out.
export async function checkIsAdmin() {
  try {
    await getDoc(doc(db, "adminCheck", "probe"));
    return true;
  } catch (err) {
    if (err.code === "permission-denied") {
      return false;
    }
    throw err;
  }
}
