import { useMemo, useRef, useEffect, useState, useCallback } from "react";
import {db} from "../../firebase";
import {collection,getDoc,getDocs, doc} from "firebase/firestore";
import { additionalGuestId } from "../../lib/rsvp/rsvpReducer";
import { createGuestSearch, getPartyMembers, EMPTY_SEARCH } from "../../lib/rsvp/guestSearch";
import ChoiceListBinary from "../shared/ChoiceListBinary";

function RsvpPage({props}){
    const name = props.name;
    const setName = props.setName;
    const partyMembers = props.partyMembers;
    const additionalGuests = props.additionalGuests;
    const rsvpStatus = props.rsvpStatus;
    const dispatch = props.dispatch;
    // stepErrors -> [{ message, guestIds }] from getStepErrors("party", ...) in Rsvp.jsx
    // showStepErrors -> true once the guest has tried to continue with errors outstanding
    const stepErrors = props.stepErrors;
    const showStepErrors = props.showStepErrors;
    const visibleErrors = showStepErrors ? stepErrors : [];

    const timeoutRef = useRef(null);

    // searchResult -> { status, guests } from guestSearch.js. status is "tooShort" | "noMatch" |
    //   "tooMany" | "found"; guests is only filled for "found".
    const [searchResult,setSearchResult] = useState(EMPTY_SEARCH);
    const [allGuests,setAllGuests] = useState([]);
    const [loadingGuests,setLoadingGuests] = useState(partyMembers.length>0 ? false:true);
    // Derived, not stored: a party is on screen exactly when one has been loaded.
    const sessionState = partyMembers.length > 0 ? "party" : "search";

    const loadExistingResponse = useCallback(async (partyIdentifier) => {

      try {

        const responseRef = doc(
          db,
          "responses",
          partyIdentifier);

        const responseSnap = await getDoc(responseRef);

        if (!responseSnap.exists()) {return;}

        dispatch({ type: "responseLoaded", partyIdentifier, data: responseSnap.data() });

      } catch (err) {

        console.error("Error loading RSVP:",err);
      }},[dispatch]);

  // Rebuilt only when the guest list changes. The search rules live in lib/rsvp/guestSearch.js.
  const searchGuests = useMemo(() => createGuestSearch(allGuests), [allGuests]);
  
  //load of all data
  useEffect(() => {
      async function loadGuests(){
        try{
           const invites = collection(db,'invitations');
           const snapshot = await getDocs(invites);
            const data = snapshot.docs.map(d => d.data());
            setAllGuests(data);
        }finally {
          setLoadingGuests(false);
        }
      }
      loadGuests();
    },[]);

  //Restore data from local storage
  useEffect(() => {

    if (allGuests.length === 0) {
      return;
    }

    // Already showing a party: this is a remount from Back, not a returning visit.
    // Restoring again would overwrite the guest's unsubmitted answers with the saved response.
    if (partyMembers.length > 0) {
      return;
    }

    if (import.meta.env.DEV) {
    localStorage.removeItem("partyIdentifier");
    }

    const savedPartyIdentifier = localStorage.getItem("partyIdentifier");

    if (!savedPartyIdentifier) {
      return;
    }

    const members = getPartyMembers(allGuests, savedPartyIdentifier);

    if (members.length === 0) {
      return;
    }

    dispatch({ type: "partySelected", guest: members[0], members });
    setName(members[0].fullName);

  loadExistingResponse(savedPartyIdentifier);}, [allGuests,partyMembers.length,loadExistingResponse,setName,dispatch]);
  

  useEffect(() => {
    return () => {
    clearTimeout(timeoutRef.current);
  };}, []);

  function handleChange(e){
    const val = e.target.value;
    setName(val);

    debouncedSearch(val);
  }

    function debouncedSearch(value) {
      clearTimeout(timeoutRef.current);

      timeoutRef.current = setTimeout(() => {
        runSearch(value);
      }, 250);
    }

    function runSearch(value) {
      setSearchResult(searchGuests(value));
    }

    function selectGuest(guest) {
    setName(guest.fullName);
    setSearchResult(EMPTY_SEARCH);
    const members = getPartyMembers(allGuests, guest.partyIdentifier);
    dispatch({ type: "partySelected", guest, members });
    loadExistingResponse(guest.partyIdentifier);
    }

    // Extra-guest name boxes under a member's row in ChoiceListBinary, one per allowedGuests.
    function renderExtraGuestInputs(guestId) {
    const member = partyMembers.find(m => m.guestId === guestId);
    return Array.from({ length: Number(member.allowedGuests) || 0 }, (_, i) => {
      const extraId = additionalGuestId(guestId, i);
      const extraGuest = additionalGuests.find(g => g.guestId === extraId);
      return (
        <input
          key={extraId}
          type="text"
          value={extraGuest?.fullName ?? ""}
          onChange={e => dispatch({ type: "additionalGuestNamed", hostGuestId: guestId, index: i, name: e.target.value })}
          disabled={rsvpStatus[guestId] === "no"}
          maxLength={60}
          placeholder="Guest's name"
          className="col-span-2 border border-black text-black bg-white px-2 py-1 disabled:opacity-50"
        />
      );
    });
    }

    function resetGuestSelection() {
    localStorage.removeItem("partyIdentifier");

    setName("");
    setSearchResult(EMPTY_SEARCH);
    dispatch({ type: "partyCleared" });
}

    if (loadingGuests) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 text-black">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-300 border-t-black" />
      <div className="text-sm">Loading your guest list...</div>
    </div>
  );
}

return (
  <>
    <div className="flex flex-col items-center">
    {sessionState === "search" && (
      <>
        <input
          type="text"
          value={name}
          onChange={handleChange}
          className="border border-black text-black bg-white"
          placeholder="Enter your name"
        />

        {searchResult.status === "tooMany" && (
          <p role="status" className="mt-2 text-white">
            Keep typing your full name to narrow the search.
          </p>
        )}

        {searchResult.status === "found" && (
          <ul className="border w-64 bg-white">
            {searchResult.guests.map(g => (
              <li
                key={g.guestId}
                onClick={() => selectGuest(g)}
                className="p-2 hover:bg-gray-200 cursor-pointer"
              >
                <div className="text-s text-black">
                  {g.fullName}
                </div>
              </li>
            ))}
          </ul>
        )}
      </>
    )}

    {sessionState === "party" && (
      <>
        <h2 className="text-lg font-bold mb-2">Your Party</h2>

        <ChoiceListBinary
          items={partyMembers.map(member => ({ id: member.guestId, label: member.fullName }))}
          values={rsvpStatus}
          onChange={(guestId, status) => dispatch({ type: "guestStatusSet", guestId, status })}
          required
          invalidIds={visibleErrors.flatMap(error => error.guestIds ?? [])}
          errorMessage={visibleErrors.map(error => error.message).join(" ") || null}
          renderAfterRow={renderExtraGuestInputs}
        />
        <br />
        <div className="flex items-center mb-2 gap-4 justify-between p-10">
          <button type="button" onClick={()=>resetGuestSelection()} className={`px-3 py-1 border rounded text-black bg-white border-gray-300 hover:bg-gray-100`}>Change Guest</button>
        </div>
      </>
    )}
    </div>
  </>
);
}

export default RsvpPage;