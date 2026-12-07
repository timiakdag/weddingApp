// The frame every page sits in: the background (one image on desktop, two stacked on mobile), the
// Navbar, and the centred content row. The page text is positioned to fit the plain centre of
// the background, so anything that must look like the real site (the admin preview) renders
// inside this same frame.
//
// The frame is exactly one window tall (h-dvh: the visible height, which on phones leaves out the
// address bar), so the page itself never scrolls and the background never stretches. The content
// row takes the height left under the Navbar; ContentWrapper pages fill it and scroll inside their
// arch. Any other page taller than the screen scrolls inside the content row.
// Props:
//   children  the page.
//   notice    optional content under the Navbar, such as App's ConnectionNotice. Passed in, so
//             the frame itself never fetches anything (the admin preview reuses it).
import Navbar from "./Navbar";
import background from "../../images/websitebackground.webp";
import mobbackground from "../../images/mobilebackground.webp";

function SiteFrame({ children, notice = null }) {
  return (
    <div className="h-dvh w-full relative overflow-hidden">
    {/* DESKTOP BACKGROUND */}
      <div
        className="hidden lg:block absolute inset-0 bg-cover bg-top"
        style={{ backgroundImage: `url(${background})` }}
      />

      {/* MOBILE BACKGROUND (two stacked images) */}
      <div className="lg:hidden flex flex-col absolute inset-0 w-full">
        <img
          src={mobbackground}
          alt="Top Mobile"
          className="flex-1 w-full object-cover"
        />

        <img
          src={mobbackground}
          alt="Bottom Mobile"
          className="flex-1 w-full object-cover rotate-180"
        />
     </div>

      {/* FOREGROUND CONTENT */}
      <div className="relative z-10 flex flex-col h-full">
        {/* data-site-nav lets the admin preview find the menu and block clicks on it. */}
        <div data-site-nav className="flex md:justify-center text-gray-50">
          <Navbar />
        </div>

        {notice}

        {/* flex-1 takes the height left under the Navbar; min-h-0 lets this row be shorter than
            its content (a flex child won't shrink below its content without it), so overflow
            scrolls here instead of pushing the page taller. */}
        <div className="flex justify-center text-gray-50 mt-6 flex-1 min-h-0 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}

export default SiteFrame;
