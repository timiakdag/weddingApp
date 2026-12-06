import '../../pages/Arch.css'

// Text mode: the area inside the arch where content scrolls. Used inside <InsideArchDiv fill>.
// Props:
//   className  its size in the arch. Defaults to h-full (all of it). RSVP passes flex-1 min-h-0 so
//              its button row can sit below, outside the scrolling.
//
// - Content is top-aligned, so growing content (opening a Q+A answer) only extends downward.
// - The mask fades content out over the top and bottom 1.5rem, so text dissolves as it scrolls to
//   the edge instead of being cut off. Callers add padding at least that deep (ContentWrapper's
//   py-6) so the first and last lines rest clear of the fade.
// - A thin, translucent white scrollbar instead of the grey system one (Chrome, Edge, Firefox;
//   Safari keeps its own overlay bars).
const SCROLL_AREA = [
  "relative arch-bg arch-container overflow-y-auto",
  "[mask-image:linear-gradient(to_bottom,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)]",
  "[scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.6)_transparent]",
].join(" ");

function ArchedTextBox({children, className = "h-full"}){
    return(<div className={`${SCROLL_AREA} ${className}`}>
            <div className="flex items-start justify-center">
                {children}
            </div>
           </div>);
}

export default ArchedTextBox;
