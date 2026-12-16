
import { NavLink } from "react-router-dom";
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
  ShieldCheck,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import logo from "../../assets/logohikariblanc.png";
import "./Sidebar.scss";

type SidebarProps = {
  open: boolean;
  onClose: () => void;
};

function Sidebar({ open, onClose }: SidebarProps) {
  const { isAdmin, role } = useAuth();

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

  const visibleMenus =
    role === "accountant"
      ? menus.filter((menu) =>
          [
            "/commandes",
            "/produits",
            "/stocks",
            "/clients",
            "/comptabilite",
          ].includes(menu.path)
        )
      : menus;

  return (
    <>
      {open && (
        <div className="sidebar-overlay" onClick={onClose} />
      )}

      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <img src={logo} alt="Vary Hikari" />
          </div>

          <nav className="sidebar-nav">
            {visibleMenus.map((menu) => {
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
          {isAdmin && (
            <NavLink
              to="/administration"
              className={({ isActive }) =>
                isActive ? "sidebar-link active" : "sidebar-link"
              }
              onClick={onClose}
            >
              <ShieldCheck size={17} strokeWidth={1.8} />
              <span>Administration</span>
            </NavLink>
          )}

          {role !== "accountant" && (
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
          )}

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
