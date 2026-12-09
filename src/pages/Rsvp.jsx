import { useReducer, useState } from "react";
import {doc, setDoc, serverTimestamp} from "firebase/firestore";
import { db } from "../firebase";
import { rsvpReducer, initialRsvpState } from "../lib/rsvp/rsvpReducer";
import { applyAttendanceRules } from "../lib/rsvp/rsvpSaveRules";
import { getStepErrors, getFormErrors } from "../lib/rsvp/rsvpFormValidation";
import { hasTypedSong } from "../lib/rsvp/songRules";
import RsvpPage from "../reactComponents/rsvp/RsvpPage"
import DietPage from "../reactComponents/rsvp/DietPage";
import SongPage from "../reactComponents/rsvp/SongPage";
import ArchedTextBox from '../reactComponents/layout/ArchedTextBox';
import InsideArchDiv from "../reactComponents/layout/InsideArchDiv";

// enabled:hover so a greyed-out button doesn't react to the mouse.
const NAV_BUTTON = "px-4 py-2 bg-white border rounded text-black enabled:hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed";

const EMPTY_SONG_ENTRIES = { yes: { artist: "", title: "" }, no: { artist: "", title: "" } };
const UNADDED_SONG_WARNING = 'Songs you typed but didn\'t add with "Add Song" won\'t be saved.';

function Rsvp(){
    //:Doc variables:
    // name -> text in the guest search box
    // rsvp -> the response being built (selectedGuest, partyMembers, additionalGuests, rsvpStatus,
    //   dietaryRequirements, songRequests). Shape and rules are in rsvpReducer.js. Update it with
    //   dispatch(action), never by setting fields directly.
    // everyone -> derived: partyMembers + named additionalGuests. Saved as partyMembers, so a guest
    //   who declined is still on record.
    // attendees -> derived: the subset of everyone whose rsvpStatus is "yes". One diet page each.
    // currentPage -> Pagination of RSVP form
    // stepKind -> derived: "party" (page 0), "diet" (pages 1..attendees), "songs" (last page).
    //   Picks the requirements in rsvpFormValidation.js.
    // stepErrors -> derived: [{ message, guestIds }] for the current step. Empty = can continue.
    // errorsShownFor -> the step key where the guest tried to continue with errors outstanding.
    //   Errors only show on that step, so moving to another step or party starts clean.
    // lastPage -> derived: the song page, or page 0 when everyone has answered and nobody is
    //   attending (there's nothing more to ask, so step 0 shows Submit).
    // submitStatus -> "idle" | "submitting" | "success" | "error"
    // songEntries -> what's typed in the song page's inputs but not yet added with "Add Song":
    //   { yes: { artist, title }, no: { artist, title } }. UI text, not part of the response, so
    //   it's useState here rather than in the reducer. It lives in Rsvp (not SongPage) so Back and
    //   Submit can warn before that text is lost.
    // unaddedSongTyped -> derived: on the song step with such text typed.
    //
    //:Doc database
    // invitations:
    //  allowedGuests - int
    //  fullName - string
    //  guestId - UUID
    //  lookupNames - array
    //  partyIdentifier - UUID
    //  partyMembers - array
    //  pages - dictionary of numbers associated to each page
    //  searchText - for fuzzy search when there is a misspelling
    //  searchTokens - helps scoring the search (not used yet)
    const [name,setName] = useState("");
    const [rsvp, dispatch] = useReducer(rsvpReducer, initialRsvpState);
    const { selectedGuest, partyMembers, additionalGuests, rsvpStatus, dietaryRequirements, songRequests } = rsvp;
    const [currentPage,setCurrentPage] = useState(0);
    const everyone = [...partyMembers, ...additionalGuests.filter(g => g.fullName.trim())];
    const attendees = everyone.filter(g => rsvpStatus[g.guestId] === "yes");
    const songPage = attendees.length + 1;
    const stepKind = currentPage === 0 ? "party" : currentPage < songPage ? "diet" : "songs";
    const stepErrors = getStepErrors(stepKind, rsvp);
    // Everyone answered and nobody is coming: no diet or song pages, so step 0 shows Submit.
    const everyoneDeclined = getStepErrors("party", rsvp).length === 0 && attendees.length === 0;
    const lastPage = everyoneDeclined ? 0 : songPage;
    const stepKey = `${selectedGuest?.partyIdentifier}:${currentPage}`;
    const [errorsShownFor, setErrorsShownFor] = useState(null);
    const showStepErrors = errorsShownFor === stepKey;
    const [submitStatus,setSubmitStatus] = useState("idle");
    const [songEntries, setSongEntries] = useState(EMPTY_SONG_ENTRIES);
    const unaddedSongTyped = stepKind === "songs" && hasTypedSong(songEntries);

    async function handleSubmit(e){
      e.preventDefault(e);

       // Submit is disabled before the last step; this keeps the rule even if the form is
       // submitted another way.
       if (!selectedGuest || currentPage !== lastPage) {
        return;
      }
      // Check every step, not just this one. Today only step 0 has requirements, so the errors
      // show there; a requirement on a later step would need to send the guest back to it.
      if (getFormErrors(rsvp).length > 0) {
        setErrorsShownFor(stepKey);
        return;
      }
      // Songs are optional, so typed-but-not-added text doesn't block; the guest just confirms
      // they're happy to lose it. Only songRequests is ever saved.
      if (unaddedSongTyped && !window.confirm(`${UNADDED_SONG_WARNING} Submit anyway?`)) {
        return;
      }
      // Save rules decide what reaches Firestore (e.g. no diet for a guest who declined).
      const saved = applyAttendanceRules(rsvp);
      try {
      setSubmitStatus("submitting");
      const partyIdentifier =
      selectedGuest.partyIdentifier;

      const responsePayload = {

        updatedAt: serverTimestamp(),
        partyIdentifier,

        selectedGuest: {
          guestId: selectedGuest.guestId,
          fullName: selectedGuest.fullName
        },

        partyMembers: everyone.map(member => member.isAdditionalGuest
          ? {
              guestId: member.guestId,
              fullName: member.fullName.trim(),
              isAdditionalGuest: true,
              hostGuestId: member.hostGuestId,
            }
          : {
              guestId: member.guestId,
              fullName: member.fullName,
            }),

        rsvpStatus: saved.rsvpStatus,

        dietaryRequirements: saved.dietaryRequirements,

        songRequests: saved.songRequests,
      };
    
    const responseRef = doc(db,"responses",partyIdentifier);

    await setDoc(responseRef,responsePayload)
    localStorage.setItem("partyIdentifier",partyIdentifier);
    setSubmitStatus("success");

    } catch (err) {

      console.error("Error saving response:",err);
      setSubmitStatus("error");
    }
  }

    /*
      Pagination functions -> should probably break this functions up a bit 
    */

    function showFormButtons() {
      if (partyMembers.length === 0) {
        return false
      }else{
        return true
      }
    }

    function handleDietaryChange(guestId, value) {
      dispatch({ type: "dietChanged", guestId, value });
    }

    function getCurrentPage() {
      let page;
      if (currentPage===0){
        page = <RsvpPage props={{
          "name" : name,
          "setName" : setName,
          "partyMembers": partyMembers,
          "additionalGuests": additionalGuests,
          "rsvpStatus": rsvpStatus,
          "dispatch": dispatch,
          "stepErrors": stepErrors,
          "showStepErrors": showStepErrors,
        }}/>;
      }else if (currentPage<songPage){
        const dietIndex = currentPage - 1;
        page = <DietPage props={{"partyMember": attendees[dietIndex],
          "dietReq": dietaryRequirements[attendees[dietIndex].guestId],
          "onDietaryChange": handleDietaryChange,
        }}/>;
      }else{
        page = <SongPage props={{songRequests, dispatch, songEntries, setSongEntries}}></SongPage>;
      }
      
      return(<div>
              {page}
            </div>);
    }

    function nextPageLogic(){
      if (stepErrors.length > 0) {
        setErrorsShownFor(stepKey);
        return;
      }
      setCurrentPage(prev => prev+1)
    }

    function prevPageLogic(){
      if (unaddedSongTyped) {
        if (!window.confirm(`${UNADDED_SONG_WARNING} Go back anyway?`)) {
          return;
        }
        setSongEntries(EMPTY_SONG_ENTRIES);
      }
      setCurrentPage(prev => prev-1)
    }

    // All three buttons show on every step; these decide which are disabled. Required answers
    // don't disable anything: Next and Submit stay clickable and show the errors instead.
    const isFirstStep = currentPage === 0;
    const isLastStep = currentPage === lastPage;

    if (submitStatus === "success") {
      return (
        <div className="text-center p-6">
          <h2 className="text-2xl mb-4">
            Thank You!
          </h2>

          <p className="break-words">
            RSVP has been successfully submitted.
          </p>
        </div>);
    }

    if (submitStatus === "error") {
      return (
        <div className="text-center p-6">
          <h2 className="text-2xl mb-4">
            Oops
          </h2>

          <p>
            Something unexpected happened. Please try again later.
          </p>
        </div>);
    }
    // Text-mode layout: the step scrolls inside the arch (ArchedTextBox), and the button row sits
    // below it, outside the scrolling, so the buttons never scroll out of view.
    return(<div className="h-full flex flex-col w-full max-w-xs lg:max-w-lg text-center">
            <h1 className="text-3xl text-center">Rsvp</h1>
            <InsideArchDiv fill>
              <form onSubmit={handleSubmit} className="h-full flex flex-col">
                <ArchedTextBox className="flex-1 min-h-0">
                  <div className="py-6 px-3 w-full">
                    {getCurrentPage()}
                  </div>
                </ArchedTextBox>
                {showFormButtons() && (
                  <div className="shrink-0 flex justify-between items-center gap-2 pt-4">
                    <button type="button" onClick={prevPageLogic} disabled={isFirstStep} className={NAV_BUTTON}>Back</button>
                    <div className="flex gap-2">
                      <button type="button" onClick={nextPageLogic} disabled={isLastStep} className={NAV_BUTTON}>Next</button>
                      <input
                        type="submit"
                        disabled={!isLastStep || submitStatus === "submitting"}
                        value={submitStatus === "submitting" ? "Submitting..." : "Submit"}
                        className={NAV_BUTTON}
                      />
                    </div>
                  </div>
                )}
              </form>
            </InsideArchDiv>
          </div>);
}
// const _ = doc(db, 'users', 'alovelace');
// const _ = collection(db, 'users');

/*
add data to firebase
try {
  const docRef = await addDoc(collection(db, "users"), {
    first: "Ada",
    last: "Lovelace",
    born: 1815
  });
  console.log("Document written with ID: ", docRef.id);
} catch (e) {
  console.error("Error adding document: ", e);
}

*/

export default Rsvp;