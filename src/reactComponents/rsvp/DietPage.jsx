// Longest dietary note a guest can type (also keeps the admin's Excel cells a sensible size).
const MAX_DIET_LENGTH = 500;

function DietPage({props}){
    /*
    partyMembers = {fullName,
                    guestId,
                    }
    */
    const partyMember = props.partyMember;
    const dietReq = props.dietReq;
    const handleDietChange = props.onDietaryChange;
    return(
        <>
        <h3 className="break-words text-center">Any Dietary Requirements for {partyMember.fullName}?</h3>
        <textarea rows={5} type="text" value={dietReq || ""} onChange={(e) => handleDietChange(partyMember.guestId,e.target.value)} maxLength={MAX_DIET_LENGTH} className="border border-black text-black bg-white resize-none w-full"/>
        </>
    );
}

export default DietPage;