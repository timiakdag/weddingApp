import Fuse from "fuse.js";
import { useMemo, useRef, useEffect, useState, useCallback } from "react";
import {db} from "../firebase";
import {collection,getDoc,getDocs, doc} from "firebase/firestore";
import { additionalGuestId } from "../pages/rsvpReducer";
import ChoiceListBinary from "./ChoiceListBinary";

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

    const [results,setResults] = useState([]);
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

  const fuse = useMemo(() => {
          return new Fuse(allGuests,{
            keys: ["searchText","lookupNames","fullName"],
            threshold: 0.35,
            ignoreLocation: true
          });
        },[allGuests]);
  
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

    const members = allGuests.filter(g => g.partyIdentifier === savedPartyIdentifier);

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
      const inp = value.trim();
      if (inp.length<2) {
        setResults([]);
        return;
      }
      const matches = searchGuests(inp);
      setResults(matches);
    }

    function searchGuests(input) {
        const tier1 = tier1Search(input);

        // Strong Tier 1 match → use it immediately
        if (tier1.length >= 1) {
            return tier1;
        }

        // Otherwise fallback to fuzzy
        return tier2Search(input);
    }

    function tier1Search(input) {
      const query = normalize(input);
      const tokens = query.split(" ").filter(Boolean);

      if (!query) return [];

      return allGuests.filter(g =>
        tokens.every(t =>
          g.lookupNames?.some(n => n.includes(t))
        )
      );
    }

    function tier2Search(input) {
    if (!input || input.length < 2) return [];

    return fuse.search(input).map(r => r.item);
    } 

    function normalize(str) {
    return str
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .trim();
    }

    function selectGuest(guest) {
    setName(guest.fullName);
    setResults([]);
    const members = allGuests.filter(g => g.partyIdentifier === guest.partyIdentifier);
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
    setResults([]);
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

        {results.length > 0 && (
          <ul className="border w-64 bg-white">
            {results.map(g => (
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