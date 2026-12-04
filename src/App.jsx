
import { lazy, Suspense } from 'react';
import './App.css';
import Home from "./pages/Home";
import About from './pages/About';
import Rsvp from './pages/Rsvp';
import Schedule from './pages/Schedule';
import Questions from './pages/Questions';
import Accommodation from './pages/Accommodation';
import {Routes, Route} from "react-router-dom";
import SiteFrame from './reactComponents/layout/SiteFrame';

// Loaded only when someone opens /admin, so guests never download the admin code or Firebase
// Auth. Deliberately not in the Navbar.
const Admin = lazy(() => import('./pages/Admin'));

function App() {
  return (
    <SiteFrame>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/ourstory" element={<About />} />
        <Route path="/q+a" element={<Questions />} />
        <Route path="/accommodation" element={<Accommodation />} />
        <Route path="/rsvp" element={<Rsvp />} />
        <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
      </Routes>
    </SiteFrame>
  );
}

export default App;
