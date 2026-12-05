import '../../pages/Arch.css'

function ArchedTextBox({children, className=""}){
    // Size comes from className: ContentWrapper fills the space left (h-full), RSVP sets a minimum.
    return(<div className={`relative arch-bg arch-container ${className}`}>
            <div className="h-full flex lg:items-center justify-center">
                {children}
            </div>
           </div>);
}

export default ArchedTextBox;