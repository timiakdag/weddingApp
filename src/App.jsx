
import './App.css';
import { Outlet } from "react-router-dom";
import SiteFrame from './reactComponents/layout/SiteFrame';
import ConnectionNotice from './reactComponents/layout/ConnectionNotice';

// The app's shell: every route renders inside the site frame. <Outlet /> is where the current
// route's page goes. The list of routes is in router.jsx.
function App() {
  return (
    <SiteFrame notice={<ConnectionNotice />}>
      <Outlet />
    </SiteFrame>
  );
}

export default App;
