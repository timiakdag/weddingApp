
import { lazy, Suspense } from 'react';
import './App.css';
import Home from "./pages/Home";
import EditableTextPage from './pages/EditableTextPage';
import Rsvp from './pages/Rsvp';
import Questions from './pages/Questions';
import Accommodation from './pages/Accommodation';
import {Routes, Route} from "react-router-dom";
import SiteFrame from './reactComponents/layout/SiteFrame';
import ConnectionNotice from './reactComponents/layout/ConnectionNotice';

// Loaded only when someone opens /admin, so guests never download the admin code or Firebase
// Auth. Deliberately not in the Navbar.
const Admin = lazy(() => import('./pages/Admin'));

function App() {
  return (
    <SiteFrame notice={<ConnectionNotice />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/schedule" element={<EditableTextPage pageId="schedule" />} />
        <Route path="/ourstory" element={<EditableTextPage pageId="ourStory" />} />
        <Route path="/q+a" element={<Questions />} />
        <Route path="/accommodation" element={<Accommodation />} />
        <Route path="/rsvp" element={<Rsvp />} />
        <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
      </Routes>
    </SiteFrame>
  );
}

export default App;
