// Firestore reads and writes for the admin's responses download. Used only by /admin.
//
// responses/{partyIdentifier}: one per party, written by the RSVP form (shape in
//   Claude/firestore-schema.md). Only admins may list the collection (console rules).
// adminExports/latest: the shared "last downloaded" marker, admin-only:
//   { exportedAt: server time, exportedBy: email,
//     latestResponseAt: the newest response updatedAt in that file, responseCount }
//   The rules require exportedAt to be the server's time and exportedBy the signed-in email.
//
// Firestore Timestamps are turned into JS Dates here, so responsesExport.js only sees Dates.
import { collection, doc, getDoc, getDocs, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../../firebase";

const lastExportRef = () => doc(db, "adminExports", "latest");

function toDate(timestamp) {
  return timestamp?.toDate?.() ?? null;
}

// Every response, as [{ id, ...fields, updatedAt: Date | null }].
// Offline, getDocs answers from the local cache instead of failing, which would make the download
// silently miss responses, so a cached answer counts as a failure (as in loadAllPageContent).
export async function loadAllResponses() {
  const snapshot = await getDocs(collection(db, "responses"));
  if (snapshot.metadata.fromCache) {
    throw new Error("Couldn't reach Firestore (answered from the offline cache).");
  }
  return snapshot.docs.map(d => {
    const data = d.data();
    return { ...data, id: d.id, updatedAt: toDate(data.updatedAt) };
  });
}

// { exportedAt, exportedBy, latestResponseAt, responseCount }, or null before the first download.
export async function loadLastExport() {
  const snap = await getDoc(lastExportRef());
  if (!snap.exists()) {
    return null;
  }
  const data = snap.data();
  return {
    exportedAt: toDate(data.exportedAt),
    exportedBy: data.exportedBy,
    latestResponseAt: toDate(data.latestResponseAt),
    responseCount: data.responseCount,
  };
}

// latestResponseAt is a Date; Firestore stores it as a Timestamp.
export function saveLastExport({ email, latestResponseAt, responseCount }) {
  return setDoc(lastExportRef(), {
    exportedAt: serverTimestamp(),
    exportedBy: email,
    latestResponseAt,
    responseCount,
  });
}
