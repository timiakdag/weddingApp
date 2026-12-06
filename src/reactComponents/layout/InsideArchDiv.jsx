// Keeps a page's content within the width of the background's arch. Every page except Admin uses it.
// Props:
//   className  the page's own classes (Home passes its fixed carousel size and arch-clip).
//   fill       text-mode pages (ContentWrapper, RSVP): also take the height left under the title,
//              and stop above the bottom flowers. The page's root must be a flex column for this.
//              Off by default, so image-mode Home keeps its own fixed size.
//
// Bottom gap: on phones and tablets the lower background image is flipped, so a crown of flowers
// runs along the bottom of the screen (about 9% of its height). pb-[12dvh] keeps content above it.
// Desktop's single image is open at the bottom, so a small gap is enough there.
const FILL = "flex-1 min-h-0 pb-[12dvh] lg:pb-6";

function InsideArchDiv({children, className = "", fill = false}){
    return(<div className={`w-8/12 md:w-1/2 lg:w-3/4 mx-auto ${fill ? FILL : ""} ${className}`}>
        {children}
    </div>);
}

export default InsideArchDiv;
