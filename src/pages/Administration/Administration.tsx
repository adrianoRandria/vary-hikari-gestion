
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Users,
  Monitor,
  ShieldCheck,
  Search,
  LoaderCircle,
  RefreshCw,
  Ban,
  CheckCircle2,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import "./Administration.scss";

type UserRole = "admin" | "accountant" | "associate" | "employee";

type UserProfile = {
  id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
};

type UserDevice = {
  id: string;
  user_id: string;
  device_id: string;
  device_label: string;
  browser: string | null;
  operating_system: string | null;
  last_seen_at: string;
  created_at: string;
  revoked_at: string | null;
};

type PendingAction =
  | { type: "active"; user: UserProfile }
  | { type: "role"; user: UserProfile; role: UserRole }
  | { type: "device"; device: UserDevice };

const roleLabels: Record<UserRole, string> = {
  admin: "Administrateur",
  accountant: "Comptable",
  associate: "Associé",
  employee: "Employé",
};

function Administration() {
  const { isAdmin } = useAuth();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [devices, setDevices] = useState<UserDevice[]>([]);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] =
    useState<PendingAction | null>(null);

  const loadData = async () => {
    if (!isAdmin) return;

    setLoading(true);
    setError("");

    const [usersResult, devicesResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, role, is_active, created_at")
        .order("created_at", { ascending: true }),

      supabase
        .from("user_devices")
        .select("*")
        .order("last_seen_at", { ascending: false }),
    ]);

    if (usersResult.error || devicesResult.error) {
      setError("Impossible de charger les données d'administration.");
      setLoading(false);
      return;
    }

    setUsers((usersResult.data || []) as UserProfile[]);
    setDevices((devicesResult.data || []) as UserDevice[]);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [isAdmin]);

  const filteredUsers = users.filter((user) => {
    const value = `${user.full_name} ${user.email || ""}`.toLowerCase();
    return value.includes(search.toLowerCase());
  });

  // const selectedDevices = devices.filter(
  //   (device) => device.user_id === selectedUser
  // );

  const executeAction = async () => {
    if (!pendingAction || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    let actionError: string | null = null;

    if (pendingAction.type === "active") {
      const { error } = await supabase
        .from("profiles")
        .update({
          is_active: !pendingAction.user.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", pendingAction.user.id);

      actionError = error?.message || null;
    }

    if (pendingAction.type === "role") {
      const { error } = await supabase
        .from("profiles")
        .update({
          role: pendingAction.role,
          updated_at: new Date().toISOString(),
        })
        .eq("id", pendingAction.user.id);

      actionError = error?.message || null;
    }

    if (pendingAction.type === "device") {
      const { error } = await supabase
        .from("user_devices")
        .update({
          revoked_at: new Date().toISOString(),
        })
        .eq("id", pendingAction.device.id);

      actionError = error?.message || null;
    }

    setSaving(false);

    if (actionError) {
      setError("L'opération n'a pas pu être effectuée.");
      return;
    }

    setPendingAction(null);
    setMessage("Modification enregistrée.");
    await loadData();
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  };

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="administration-page">
      <div className="administration-header">
        <div>
          <h2>Administration</h2>
          <p>Gestion des comptes utilisateurs et des appareils.</p>
        </div>

        <button
          type="button"
          className="administration-refresh"
          onClick={() => void loadData()}
          disabled={loading}
        >
          <RefreshCw size={14} />
          Actualiser
        </button>
      </div>

      <div className="administration-stats">
        <div className="administration-stat">
          <Users size={17} />
          <div>
            <strong>{users.length}</strong>
            <span>Comptes</span>
          </div>
        </div>

        <div className="administration-stat">
          <CheckCircle2 size={17} />
          <div>
            <strong>{users.filter((user) => user.is_active).length}</strong>
            <span>Comptes actifs</span>
          </div>
        </div>

        <div className="administration-stat">
          <Monitor size={17} />
          <div>
            <strong>
              {devices.filter((device) => !device.revoked_at).length}
            </strong>
            <span>Appareils autorisés</span>
          </div>
        </div>
      </div>

      {error && <div className="administration-error">{error}</div>}
      {message && <div className="administration-success">{message}</div>}

      <section className="administration-card">
        <div className="administration-card-header">
          <div>
            <h3>Comptes utilisateurs</h3>
            <p>Gérez les accès et les autorisations.</p>
          </div>

          <div className="administration-search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Rechercher un utilisateur..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="administration-loading">
            <LoaderCircle size={18} className="administration-spin" />
            Chargement des comptes...
          </div>
        ) : (
          <div className="administration-users">
            {filteredUsers.map((user) => {
              const userDevices = devices.filter(
                (device) => device.user_id === user.id
              );

              return (
                <div className="administration-user" key={user.id}>
                  <div className="administration-user-main">
                    <div className="administration-avatar">
                      {user.full_name.charAt(0).toUpperCase()}
                    </div>

                    <div className="administration-user-info">
                      <strong>{user.full_name}</strong>
                      <span>{user.email || "E-mail non renseigné"}</span>
                      <small>
                        Créé le {formatDate(user.created_at)}
                      </small>
                    </div>
                  </div>

                  <div className="administration-user-controls">
                    <select
                      value={user.role}
                      disabled={saving || user.role === "admin" && users.filter((item) => item.role === "admin" && item.is_active).length === 1}
                      onChange={(event) =>
                        setPendingAction({
                          type: "role",
                          user,
                          role: event.target.value as UserRole,
                        })
                      }
                    >
                      {Object.entries(roleLabels).map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                    </select>

                    <span
                      className={`administration-status ${
                        user.is_active ? "is-active" : "is-inactive"
                      }`}
                    >
                      {user.is_active ? "Actif" : "Désactivé"}
                    </span>

                    <button
                      type="button"
                      className="administration-action"
                      disabled={saving || user.role === "admin" && users.filter((item) => item.role === "admin" && item.is_active).length === 1}
                      onClick={() =>
                        setPendingAction({ type: "active", user })
                      }
                    >
                      {user.is_active ? (
                        <>
                          <Ban size={13} />
                          Désactiver
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={13} />
                          Activer
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="administration-device-toggle"
                      onClick={() =>
                        setSelectedUser(
                          selectedUser === user.id ? null : user.id
                        )
                      }
                    >
                      <Monitor size={13} />
                      {userDevices.length} appareil(s)
                    </button>
                  </div>

                  {selectedUser === user.id && (
                    <div className="administration-device-list">
                      <div className="administration-device-title">
                        <ShieldCheck size={14} />
                        Appareils de {user.full_name}
                      </div>

                      {userDevices.length === 0 ? (
                        <p className="administration-no-device">
                          Aucun appareil enregistré.
                        </p>
                      ) : (
                        userDevices.map((device) => (
                          <div
                            className="administration-device"
                            key={device.id}
                          >
                            <div>
                              <strong>{device.device_label}</strong>
                              <span>
                                Dernière activité : {formatDate(device.last_seen_at)}
                              </span>
                              <small>
                                {device.revoked_at
                                  ? `Révoqué le ${formatDate(device.revoked_at)}`
                                  : "Accès autorisé"}
                              </small>
                            </div>

                            {device.revoked_at ? (
                              <span className="administration-revoked">
                                Révoqué
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="administration-revoke"
                                onClick={() =>
                                  setPendingAction({
                                    type: "device",
                                    device,
                                  })
                                }
                              >
                                Révoquer
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {filteredUsers.length === 0 && (
              <div className="administration-empty">
                Aucun utilisateur trouvé.
              </div>
            )}
          </div>
        )}
      </section>

      {pendingAction && (
        <div className="administration-modal-overlay">
          <div className="administration-modal">
            <button
              type="button"
              className="administration-modal-close"
              onClick={() => setPendingAction(null)}
              disabled={saving}
            >
              <X size={16} />
            </button>

            <h3>Confirmer cette opération</h3>

            <p>
              {pendingAction.type === "active" &&
                `Voulez-vous ${
                  pendingAction.user.is_active ? "désactiver" : "activer"
                } le compte de ${pendingAction.user.full_name} ?`}

              {pendingAction.type === "role" &&
                `Attribuer le rôle « ${roleLabels[pendingAction.role]} » à ${pendingAction.user.full_name} ?`}

              {pendingAction.type === "device" &&
                `Voulez-vous révoquer l'accès de l'appareil « ${pendingAction.device.device_label} » ?`}
            </p>

            <div className="administration-modal-actions">
              <button
                type="button"
                className="administration-cancel"
                onClick={() => setPendingAction(null)}
                disabled={saving}
              >
                Annuler
              </button>

              <button
                type="button"
                className="administration-confirm"
                onClick={() => void executeAction()}
                disabled={saving}
              >
                {saving ? (
                  <LoaderCircle size={14} className="administration-spin" />
                ) : (
                  "Confirmer"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Administration;
