
import { useLocation } from "react-router-dom";
import {
  Menu,
  Bell,
  ChevronDown,
  UserRound,
} from "lucide-react";

import "./Header.scss";

type HeaderProps = {
  onMenuClick: () => void;
};

function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();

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

  const title = titles[location.pathname] || "Vary Hikari Gestion";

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

        <div className="header-profile">
          <div className="header-avatar">
            <UserRound size={17} />
          </div>

          <div className="header-user">
            <strong>Administrateur</strong>
            <span>Administration</span>
          </div>

          <ChevronDown size={15} />
        </div>
      </div>
    </header>
  );
}

export default Header;
