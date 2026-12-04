// The frame every page sits in: the background (one image on desktop, two stacked on mobile), the
// Navbar, and the centred content row. The page text is positioned to fit the plain centre of
// the background, so anything that must look like the real site (the admin preview) renders
// inside this same frame.
// Props: children (the page).
import Navbar from "./Navbar";
import background from "../../images/websitebackground.webp";
import mobbackground from "../../images/mobilebackground.webp";

function SiteFrame({ children }) {
  return (
    <div className="min-h-screen w-full relative">
    {/* DESKTOP BACKGROUND */}
      <div
        className="hidden lg:block absolute inset-0 bg-cover bg-top"
        style={{ backgroundImage: `url(${background})` }}
      />

      {/* MOBILE BACKGROUND (two stacked images) */}
      <div className="lg:hidden flex flex-col absolute inset-0 min-h-screen w-full">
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
      <div className="relative z-10 flex flex-col min-h-screen">
        <div className="flex md:justify-center text-gray-50">
          <Navbar />
        </div>

        <div className="flex justify-center text-gray-50 mt-6 flex-grow">
          {children}
        </div>
      </div>
    </div>
  );
}

export default SiteFrame;
