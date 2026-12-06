import PageHeader from './PageHeader';
import InsideArchDiv from './InsideArchDiv';
import ArchedTextBox from "./ArchedTextBox";

// A text-mode page: the title, then the arch (filling the height left), with the text scrolling
// inside it. The arch rules live in InsideArchDiv (fill) and ArchedTextBox; this only adds the
// text styling. py-6 keeps the first and last lines clear of ArchedTextBox's edge fade.
const TEXT_COLUMN = "py-6 px-8 lg:px-20 max-w-prose md:w-[250px] lg:w-auto text-center leading-relaxed text-base lg:text-lg";

function ContentWrapper({title,children}){
    return(<div className='w-full h-full flex flex-col'>
            <PageHeader title={title}/>
            <br></br>
            <InsideArchDiv fill>
                {/* Desktop: the arch area is 75% of the window, which reaches the side vines, so
                    the scroll area is narrowed to 80% of it (about the middle 60% of the window)
                    to keep the scrollbar in the red. Phones are already narrow enough. */}
                <ArchedTextBox className="h-full lg:w-4/5 lg:mx-auto">
                    <div className={TEXT_COLUMN}>
                        {children}
                    </div>
                </ArchedTextBox>
            </InsideArchDiv>
           </div>)
}

export default ContentWrapper;