// The site's routes: which page each URL shows. App is the parent route, so every page renders
// inside its frame.
//
// This is a "data router" (createBrowserRouter + <RouterProvider> in index.jsx) rather than
// <BrowserRouter> + <Routes>. The URLs and pages are the same, but a data router lets a page hold a
// navigation and ask first (useBlocker), which the admin editor uses to protect unsaved drafts.
import { lazy, Suspense } from 'react';
import { createBrowserRouter, createRoutesFromElements, Route } from "react-router-dom";
import App from './App';
import Home from "./pages/Home";
import EditableTextPage from './pages/EditableTextPage';
import Rsvp from './pages/Rsvp';
import Questions from './pages/Questions';

// Loaded only when someone opens /admin, so guests never download the admin code or Firebase
// Auth. Deliberately not in the Navbar.
const Admin = lazy(() => import('./pages/admin/Admin'));

export const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<App />}>
      <Route path="/" element={<Home />} />
      <Route path="/schedule" element={<EditableTextPage pageId="schedule" />} />
      <Route path="/ourstory" element={<EditableTextPage pageId="ourStory" />} />
      <Route path="/q+a" element={<Questions />} />
      <Route path="/accommodation" element={<EditableTextPage pageId="accommodation" />} />
      <Route path="/rsvp" element={<Rsvp />} />
      <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
    </Route>
  )
);
