
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  Bell,
  ChevronDown,
  UserRound,
  LogOut,
} from "lucide-react";

import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";

import "./Header.scss";

type HeaderProps = {
  onMenuClick: () => void;
};

function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { role } = useAuth();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const titles: Record<string, string> = {
    "/dashboard": "Tableau de bord",
    "/commandes": "Commandes",
    "/produits": "Produits",
    "/stocks": "Stocks",
    "/fournisseurs": "Fournisseurs",
    "/clients": "Clients",
    "/comptabilite": "Comptabilité",
    "/rapports": "Rapports",
    "/parametres": "Paramètres",
  };

  const roleLabels: Record<string, string> = {
    admin: "Administrateur",
    accountant: "Comptable",
    associate: "Associé",
    employee: "Employé",
  };

  const userRole = role ? roleLabels[role] : "Utilisateur";
  const title = titles[location.pathname] || "Vary Hikari Gestion";

  const handleLogout = async () => {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      setLoggingOut(false);
      return;
    }

    setShowProfileMenu(false);
    navigate("/login", { replace: true });
  };

  return (
    <header className="header">
      <div className="header-left">
        <button
          className="header-menu"
          type="button"
          onClick={onMenuClick}
          aria-label="Ouvrir le menu"
        >
          <Menu size={20} />
        </button>

        <div className="header-title">
          <h1>{title}</h1>
          <p>Espace de gestion Vary Hikari</p>
        </div>
      </div>

      <div className="header-right">
        <button
          className="header-notification"
          type="button"
          aria-label="Notifications"
        >
          <Bell size={18} />
          <span />
        </button>

        <div className="header-profile-container">
          <button
            className="header-profile"
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            aria-expanded={showProfileMenu}
          >
            <div className="header-avatar">
              <UserRound size={17} />
            </div>

            <div className="header-user">
              <strong>{userRole}</strong>
              <span>{role === "admin" ? "Administration" : "Lecture seule"}</span>
            </div>

            <ChevronDown
              size={15}
              className={showProfileMenu ? "header-chevron-open" : ""}
            />
          </button>

          {showProfileMenu && (
            <div className="header-dropdown">
              <div className="header-dropdown-info">
                <strong>{userRole}</strong>
                <span>
                  {role === "admin"
                    ? "Accès complet"
                    : "Accès en lecture seule"}
                </span>
              </div>

              <button
                className="header-logout"
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                <LogOut size={15} />
                <span>
                  {loggingOut ? "Déconnexion..." : "Se déconnecter"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
