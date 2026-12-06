
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  Bell,
  ChevronDown,
  UserRound,
  LogOut,
  BellRing,
  X,
  LoaderCircle,
} from "lucide-react";

import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";

import "./Header.scss";

type HeaderProps = {
  onMenuClick: () => void;
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  reference_id: string | null;
  reference_type: string | null;
  target_path: string | null;
  created_at: string;
};

function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { role } = useAuth();

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [notificationError, setNotificationError] = useState("");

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

  // Charger les notifications et écouter les changements Supabase
  useEffect(() => {
    let active = true;
    let notificationChannel: ReturnType<typeof supabase.channel> | null = null;
    let readChannel: ReturnType<typeof supabase.channel> | null = null;

    const loadNotifications = async () => {
      setLoadingNotifications(true);
      setNotificationError("");

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        if (active) {
          setNotifications([]);
          setReadIds([]);
          setLoadingNotifications(false);
        }
        return;
      }

      const userId = authData.user.id;

      const [notificationsResult, readsResult] = await Promise.all([
        supabase
          .from("notifications")
          .select(
            "id, title, message, type, reference_id, reference_type, target_path, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(50),

        supabase
          .from("notification_reads")
          .select("notification_id")
          .eq("user_id", userId),
      ]);

      if (!active) return;

      if (notificationsResult.error || readsResult.error) {
        setNotificationError(
          "Impossible de charger les notifications."
        );
        setLoadingNotifications(false);
        return;
      }

      setNotifications(notificationsResult.data || []);
      setReadIds(
        (readsResult.data || []).map((item) => item.notification_id)
      );
      setLoadingNotifications(false);

      // Nouvelles notifications
      notificationChannel = supabase
        .channel("header-notifications")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "notifications",
          },
          () => {
            void refreshNotifications();
          }
        )
        .subscribe();

      // Notifications lues par cet utilisateur
      readChannel = supabase
        .channel(`header-notification-reads-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notification_reads",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const notificationId = (
              payload.new as { notification_id: string }
            ).notification_id;

            setReadIds((previous) =>
              previous.includes(notificationId)
                ? previous
                : [...previous, notificationId]
            );
          }
        )
        .subscribe();
    };

    const refreshNotifications = async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select(
          "id, title, message, type, reference_id, reference_type, target_path, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(50);

      if (!active || error || !data) return;

      setNotifications(data);
    };

    void loadNotifications();

    return () => {
      active = false;

      if (notificationChannel) {
        void supabase.removeChannel(notificationChannel);
      }

      if (readChannel) {
        void supabase.removeChannel(readChannel);
      }
    };
  }, []);

  const unreadCount = notifications.filter(
    (notification) => !readIds.includes(notification.id)
  ).length;

  const handleMarkAsRead = async (notification: Notification) => {
    const { data: authData } = await supabase.auth.getUser();

    if (!authData.user) return;

    const { error } = await supabase
      .from("notification_reads")
      .upsert(
        {
          notification_id: notification.id,
          user_id: authData.user.id,
        },
        {
          onConflict: "notification_id,user_id",
          ignoreDuplicates: true,
        }
      );

    if (error) {
      setNotificationError(
        "Impossible de marquer cette notification comme lue."
      );
      return;
    }

    setReadIds((previous) =>
      previous.includes(notification.id)
        ? previous
        : [...previous, notification.id]
    );

    setNotificationError("");

    setShowNotifications(false);

    if (notification.target_path) {
      navigate(notification.target_path);
    }
  };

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

  const toggleNotifications = () => {
    setShowNotifications((previous) => !previous);
    setShowProfileMenu(false);
  };

  const toggleProfileMenu = () => {
    setShowProfileMenu((previous) => !previous);
    setShowNotifications(false);
  };

  const formatNotificationDate = (date: string) => {
    return new Date(date).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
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
        {/* Notifications */}
        <div className="header-notification-container">
          <button
            className={`header-notification ${
              showNotifications ? "header-notification-active" : ""
            }`}
            type="button"
            onClick={toggleNotifications}
            aria-label="Notifications"
            aria-expanded={showNotifications}
          >
            <Bell size={18} />

           {unreadCount > 0 && (
            <span className="header-notification-dot" />
          )}
          </button>

          {showNotifications && (
            <div className="header-notification-panel">
              <div className="header-notification-heading">
                <div>
                  <h3>Centre de notifications</h3>
                  <p>
                    {unreadCount > 0
                      ? `${unreadCount} non lue(s)`
                      : "Toutes vos notifications sont lues"}
                  </p>
                </div>

                <button
                  type="button"
                  className="header-notification-close"
                  onClick={() => setShowNotifications(false)}
                  aria-label="Fermer"
                >
                  <X size={17} />
                </button>
              </div>

              {loadingNotifications ? (
                <div className="header-notification-status">
                  <LoaderCircle size={20} className="notification-loader" />
                  <span>Chargement des notifications...</span>
                </div>
              ) : notificationError ? (
                <div className="header-notification-status header-notification-error">
                  {notificationError}
                </div>
              ) : notifications.length === 0 ? (
                <div className="header-notification-empty">
                  <div className="header-notification-empty-icon">
                    <BellRing size={23} />
                  </div>

                  <strong>Aucune notification</strong>

                  <p>
                    Les nouvelles commandes, les stocks faibles et
                    les mouvements importants apparaîtront ici.
                  </p>
                </div>
              ) : (
                <div className="header-notification-list">
                  {notifications.map((notification) => {
                    const isRead = readIds.includes(notification.id);

                    return (
                      <button
                        type="button"
                        key={notification.id}
                        className={`header-notification-item ${
                          !isRead ? "notification-unread" : ""
                        }`}
                        onClick={() => handleMarkAsRead(notification)}
                      >
                        <div className="header-notification-item-icon">
                          <BellRing size={16} />
                        </div>

                        <div className="header-notification-item-content">
                          <div className="header-notification-item-top">
                            <strong>{notification.title}</strong>
                            {!isRead && (
                              <span className="notification-unread-dot" />
                            )}
                          </div>

                          <p>{notification.message}</p>

                          <span className="notification-date">
                            {formatNotificationDate(notification.created_at)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* <div className="header-notification-footer">
                <span>Vary Hikari Gestion</span>
                <span>Centre de notifications</span>
              </div> */}
            </div>
          )}
        </div>

        {/* Profil */}
        <div className="header-profile-container">
          <button
            className="header-profile"
            type="button"
            onClick={toggleProfileMenu}
            aria-expanded={showProfileMenu}
          >
            <div className="header-avatar">
              <UserRound size={17} />
            </div>

            <div className="header-user">
              <strong>{userRole}</strong>
              <span>
                {role === "admin" ? "Administration" : "Lecture seule"}
              </span>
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
