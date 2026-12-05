import PageHeader from './PageHeader';
import InsideArchDiv from './InsideArchDiv';
import ArchedTextBox from "./ArchedTextBox";

// The page fills the height SiteFrame leaves under the Navbar. The title keeps its natural
// height, the arch takes the rest (flex-1 min-h-0), and long text scrolls inside the arch, so the
// text always stays in the plain centre of the background whatever the screen size.
//
// Bottom gap: on phones and tablets the lower background image is flipped, so a crown of flowers
// runs along the bottom of the screen (about 9% of its height). pb-[12dvh] keeps the scroll area
// above it. Desktop's single image is open at the bottom, so a small gap is enough there.
const ARCH_AREA = "flex-1 min-h-0 pb-[12dvh] lg:pb-6";

// The scrolling text column:
// - self-start pins it to the top of the arch, so growing content (opening a Q+A answer) only
//   extends downward instead of staying centred and pushing text up.
// - The mask fades text out over the top and bottom 1.5rem, so text dissolves as it scrolls to
//   the edge instead of being cut off. py-6 puts that much padding inside the scroll area, so
//   the first and last lines rest clear of the fade.
// - A thin, translucent white scrollbar instead of the grey system one (Chrome, Edge, Firefox;
//   Safari keeps its own overlay bars).
const TEXT_COLUMN = [
  "self-start max-h-full overflow-y-auto py-6",
  "px-8 lg:px-20 max-w-prose md:w-[250px] lg:w-auto",
  "text-center leading-relaxed text-base lg:text-lg",
  "[mask-image:linear-gradient(to_bottom,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)]",
  "[scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.6)_transparent]",
].join(" ");

function ContentWrapper({title,children}){
    return(<div className='w-full h-full flex flex-col'>
            <PageHeader title={title}/>
            <br></br>
            <InsideArchDiv className={ARCH_AREA}>
                <ArchedTextBox className="h-full">
                    <div className={TEXT_COLUMN}>
                        {children}
                    </div>
                </ArchedTextBox>
            </InsideArchDiv>
           </div>)
}

export default ContentWrapper;