
import { useState } from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "../components/Sidebar/Sidebar";
import Header from "../components/Header/Header";

import "./MainLayout.scss";

function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="layout">
      <Sidebar
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />

      <div className="layout-main">
        <Header onMenuClick={() => setMenuOpen(true)} />

        <main className="layout-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
