
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Warehouse,
  Truck,
  Users,
  Wallet,
  ChartNoAxesCombined,
  Settings,
 
  
} from "lucide-react";

import logo from "../../assets/logohikariblanc.png";
import "./Sidebar.scss";

type SidebarProps = {
  open: boolean;
  onClose: () => void;
};

function Sidebar({ open, onClose }: SidebarProps) {
  // const navigate = useNavigate();

  const menus = [
    {
      name: "Tableau de bord",
      path: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Commandes",
      path: "/commandes",
      icon: ShoppingBag,
    },
    {
      name: "Produits",
      path: "/produits",
      icon: Package,
    },
    {
      name: "Stocks",
      path: "/stocks",
      icon: Warehouse,
    },
    {
      name: "Fournisseurs",
      path: "/fournisseurs",
      icon: Truck,
    },
    {
      name: "Clients",
      path: "/clients",
      icon: Users,
    },
    {
      name: "Comptabilité",
      path: "/comptabilite",
      icon: Wallet,
    },
    {
      name: "Rapports",
      path: "/rapports",
      icon: ChartNoAxesCombined,
    },
  ];

  // const handleLogout = () => {
  //   navigate("/login");
  //   onClose();
  // };

  return (
    <>
      {open && (
        <div className="sidebar-overlay" onClick={onClose} />
      )}

      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <img src={logo} alt="Vary Hikari" />

            {/* <button
              className="sidebar-close"
              type="button"
              onClick={onClose}
              aria-label="Fermer le menu"
            >
              <X size={19} />
            </button> */}
          </div>

          {/* <div className="sidebar-label">
            MENU PRINCIPAL
          </div> */}

          <nav className="sidebar-nav">
            {menus.map((menu) => {
              const Icon = menu.icon;

              return (
                <NavLink
                  key={menu.path}
                  to={menu.path}
                  className={({ isActive }) =>
                    isActive ? "sidebar-link active" : "sidebar-link"
                  }
                  onClick={onClose}
                >
                  <Icon size={15} strokeWidth={1.8} />
                  <span>{menu.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <NavLink
            to="/parametres"
            className={({ isActive }) =>
              isActive ? "sidebar-link active" : "sidebar-link"
            }
            onClick={onClose}
          >
            <Settings size={17} strokeWidth={1.8} />
            <span>Paramètres</span>
          </NavLink>

          {/* <button
            className="sidebar-logout"
            type="button"
            onClick={handleLogout}
          >
            <LogOut size={17} strokeWidth={1.8} />
            <span>Déconnexion</span>
          </button> */}

          <div className="sidebar-footer">
            Vary Hikari Gestion
            <span>Version 1.0.0</span>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
